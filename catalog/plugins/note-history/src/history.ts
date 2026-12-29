// Records changes in the order they happened, one at a time, and takes a note back to an earlier text.
import type { DiffLine } from 'helenite';
import { compare, nearChanges } from './lines';
import { MAX_SIZE, isTick, skipped, type By, type Skipped } from './rules';
import type { Change, HistoryStore, Session, Stat } from './store';

/** The notes themselves. */
export interface Notes {
  read(path: string): Promise<string>;
  /** Saves what is typed in the note's editors and not saved yet. Throws when it could not. */
  saveTyping(path: string): Promise<void>;
  /** Writes `text` only if the note still reads `expected` and nothing unsaved is typed in it. Returns whether it did. */
  replace(path: string, expected: string, text: string): Promise<boolean>;
}

export interface Seen {
  path: string;
  stat?: Stat;
  text: Promise<string>;
  /** A view of the note was saving it. */
  saving: boolean;
  /** A box was ticked in reading view a moment ago: that is written by the vault, not by a view. */
  ticked: boolean;
  /** Texts typed in the note's other editors and not saved, which this change is about to replace on screen. */
  typed: string[];
}

/** Tells which session wrote a note at these times; null when that is not certain. `times` may grow while it looks. */
export type Who = (path: string, times: readonly number[]) => Promise<Session | null>;

export interface Listing {
  changes: Change[];
  skipped: Skipped | null;
}

const TRIES = 5;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export class History {
  private tail: Promise<unknown> = Promise.resolve();
  /** The text a note is being taken back to, so its change is told from one from outside. */
  private goingTo = new Map<string, string>();

  /** Changes whose session is being looked up, with the times the note was written. */
  private asking = new Map<string, number[]>();

  constructor(private store: HistoryStore, private notes: Notes, private changed: (path: string) => void, private now: () => number = Date.now, private settle = 400, private who?: Who) {}

  /** Runs after everything asked for before it. */
  private next<T>(job: () => Promise<T>): Promise<T> {
    const run = this.tail.then(job);
    this.tail = run.catch(() => undefined);
    return run;
  }

  private failed = (path: string) => (e: unknown) => console.error(`[note-history] a change to ${path} could not be kept`, e);

  /** The note was changed. */
  saw(o: Seen): Promise<void> {
    o.text.catch(() => undefined);
    return this.next(async () => {
      let text = await o.text;
      const head = await this.headText(o.path);
      // Another program empties a file before it fills it: look again before saying everything went.
      if (!text && head && !o.saving) {
        await wait(this.settle);
        text = await this.notes.read(o.path);
      }
      let any = false;
      for (const typed of o.typed) if (typed !== text && !skipped(typed)) any = (await this.store.record(o.path, typed, 'you', { now: this.now() })) || any;
      const by = this.source(o, head, text);
      const recorded = !skipped(text) && (await this.store.record(o.path, text, by, { now: this.now(), stat: o.stat }));
      if (recorded || any) this.changed(o.path);
      if (by === 'outside' && o.stat) await this.ask(o.path, o.stat.mtime, recorded);
    }).catch(this.failed(o.path));
  }

  /** Looks up the session behind the change just recorded, without holding up what comes next. */
  private async ask(path: string, time: number, recorded: boolean): Promise<void> {
    // Written again with nothing new to see: the text of the change may be from either write.
    if (!recorded) return void this.asking.get(path)?.push(time);
    const change = (await this.store.read(path))?.changes.at(-1);
    if (!this.who || !change) return;
    const times = [time];
    this.asking.set(path, times);
    void this.who(path, times)
      .then((session) => session && this.next(() => this.store.name(path, change.id, session, this.now())).then((kept) => kept && this.changed(path)))
      .catch((e: unknown) => console.error(`[note-history] the session behind a change to ${path} could not be looked up`, e))
      .finally(() => this.asking.get(path) === times && this.asking.delete(path));
  }

  private source(o: Seen, head: string | null, text: string): By {
    if (this.goingTo.get(o.path) === text) return 'back';
    return o.saving || (o.ticked && head !== null && isTick(head, text)) ? 'you' : 'outside';
  }

  private async headText(path: string): Promise<string | null> {
    const note = await this.store.read(path);
    return note && this.store.text(path, note.head.text).catch(() => null);
  }

  /** Keeps the note as it is now, unless it is as last seen. What changed while Helenite was closed is one change. */
  check(path: string, stat: Stat): Promise<void> {
    if (stat.size > MAX_SIZE) return Promise.resolve();
    return this.next(async () => {
      if (await this.store.current(path, stat, this.now())) return;
      const text = await this.notes.read(path);
      if (!skipped(text) && (await this.store.record(path, text, 'outside', { now: this.now(), stat, at: stat.mtime }))) this.changed(path);
    }).catch(this.failed(path));
  }

  moved(from: string, to: string): Promise<void> {
    return this.next(() => this.store.move(from, to, this.now())).then(() => this.changed(to), this.failed(to));
  }

  dropGone(paths: string[]): Promise<void> {
    return this.next(() => this.store.dropGone(paths, this.now())).catch((e: unknown) => console.error('[note-history] old history could not be removed', e));
  }

  list(path: string): Promise<Listing> {
    return this.next(async () => {
      const note = await this.store.read(path);
      const why = skipped(await this.notes.read(path).catch(() => ''));
      return { changes: note?.changes ?? [], skipped: why };
    });
  }

  /** The lines a change added and removed. */
  lines(path: string, id: string): Promise<DiffLine[]> {
    return this.next(async () => {
      const change = (await this.store.read(path))?.changes.find((c) => c.id === id);
      if (!change) throw new Error('This change is no longer kept.');
      return nearChanges(compare(await this.store.text(path, change.before), await this.store.text(path, change.after)));
    });
  }

  /**
   * Puts the note back to how it was before a change. Unsaved typing is saved and the text there now is kept first,
   * whatever its size or kind; nothing is written until both are on disk. False when the note already reads so.
   */
  async goBack(path: string, id: string): Promise<boolean> {
    for (let i = 0; i < TRIES; i++) {
      await this.notes.saveTyping(path);
      const texts = await this.next(async () => {
        const current = await this.notes.read(path);
        if (await this.store.record(path, current, 'outside', { now: this.now() })) this.changed(path);
        const note = await this.store.read(path);
        const change = note?.changes.find((c) => c.id === id);
        if (!note || !change) throw new Error('This change is no longer kept.');
        if ((await this.store.text(path, note.head.text)) !== current) throw new Error('The text there now could not be kept.');
        return { current, target: await this.store.text(path, change.before) };
      });
      if (texts.current === texts.target) return false;
      this.goingTo.set(path, texts.target);
      try {
        if (!(await this.notes.replace(path, texts.current, texts.target))) continue;
        // The vault has told of the write by now; this is for when it did not.
        await this.next(() => this.store.record(path, texts.target, 'back', { now: this.now() }));
      } finally {
        this.goingTo.delete(path);
      }
      this.changed(path);
      return true;
    }
    throw new Error('The note keeps changing. Try again in a moment.');
  }
}
