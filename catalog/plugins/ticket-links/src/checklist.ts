// The button beside each open checklist line of a rendered note, and what a press does: New ticket opens with the line,
// and the ids it adds are written at the end of that line.
import { findIds } from './find';
import { LINK } from './mark';
import { locate, openText, ticketPrompt, writeIds, type TaskLine } from './tasks';

export const BUTTON = 'ticket-make';
const ITEM = 'li.task-list-item[data-line]';
const EMBED = '.internal-embed, .markdown-embed';

/** A note. The same object after a rename, with its new path. */
export interface Note {
  path: string;
}

export interface Host {
  /** Whether a ticket can be made: the work queue is on. */
  ready(): boolean;
  exists(id: string): boolean;
  ask(prompt: string): Promise<string[]>;
  heading(note: Note, line: number): string | undefined;
  /** Changes the note's text. False when the note is gone. */
  process(note: Note, change: (text: string) => string): Promise<boolean>;
  button(parent: HTMLElement, busy: boolean, press: () => void): HTMLElement;
  say(message: string): void;
}

interface Place extends TaskLine {
  note: Note;
}

const nameOf = (note: Note): string => note.path.replace(/^.*\//, '').replace(/\.md$/, '');

export class Checklist {
  private readonly places = new WeakMap<Element, Place>();
  /** Lines whose ticket is being written. A note drawn again meanwhile finds its busy buttons here. */
  private readonly waiting = new Set<Place>();
  /** Ids written here: the board can be a moment behind the note. */
  private readonly added = new Set<string>();
  private stopped = false;

  constructor(private readonly host: Host) {}

  /** A section of a note was drawn from the source that starts at `lineStart`. */
  drawn(section: HTMLElement, note: Note, source: { text: string; lineStart: number }): void {
    let lines: string[] | null = null;
    for (const item of Array.from(section.querySelectorAll<HTMLElement>(ITEM))) {
      const embed = item.closest(EMBED);
      // A note shown inside this one counts its lines from its own start.
      if (embed && embed !== section && section.contains(embed)) continue;
      lines ??= source.text.split('\n');
      const index = source.lineStart + Number(item.dataset.line);
      if (openText(lines[index]) === null) continue;
      this.places.set(item, { note, index, lines });
      this.dress(item);
    }
  }

  /** Brings the buttons under `root` up to date, after the queue or a waiting line changed. */
  update(root: ParentNode): void {
    for (const item of Array.from(root.querySelectorAll<HTMLElement>(ITEM))) this.dress(item);
  }

  stop(roots: Iterable<ParentNode>): void {
    this.stopped = true;
    for (const root of roots) for (const el of Array.from(root.querySelectorAll(`.${BUTTON}`))) el.remove();
  }

  private dress(item: HTMLElement): void {
    const place = this.places.get(item);
    if (!place) return;
    const old = item.querySelector<HTMLElement>(`:scope > .${BUTTON}`);
    const want = !this.host.ready() || this.hasTicket(item, place) ? null : this.isWaiting(place) ? 'busy' : 'idle';
    if ((old?.dataset.state ?? null) === want) return;
    old?.remove();
    if (!want) return;
    const button = this.host.button(item, want === 'busy', () => void this.make(place, item.ownerDocument));
    button.classList.add(BUTTON);
    button.dataset.state = want;
    // After the box, so that Tab goes from a line's box to its button.
    item.querySelector(':scope > input')?.after(button);
  }

  private hasTicket(item: HTMLElement, { index, lines }: Place): boolean {
    if (findIds(lines[index], (id) => this.added.has(id) || this.host.exists(id)).length) return true;
    return Array.from(item.querySelectorAll(`a.${LINK}`)).some((link) => link.closest('li') === item);
  }

  private isWaiting({ note, index, lines }: Place): boolean {
    return Array.from(this.waiting).some((w) => w.note === note && locate(lines, w) === index);
  }

  private async make(place: Place, doc: Document): Promise<void> {
    if (this.isWaiting(place)) return;
    this.waiting.add(place);
    this.update(doc);
    try {
      const { note, index } = place;
      const ids = await this.host.ask(ticketPrompt(place, note.path, this.host.heading(note, index)));
      if (ids.length && !this.stopped) await this.write(place, ids);
    } catch (e) {
      this.host.say(e instanceof Error ? e.message : String(e));
    } finally {
      this.waiting.delete(place);
      if (!this.stopped) this.update(doc);
    }
  }

  private async write(place: Place, ids: string[]): Promise<void> {
    for (const id of ids) this.added.add(id);
    const names = ids.join(', ');
    const were = ids.length === 1 ? 'was' : 'were';
    let written = false;
    let there: boolean;
    try {
      there = await this.host.process(place.note, (text) => {
        const next = writeIds(text, place, ids);
        written = next !== null;
        return next ?? text;
      });
    } catch (e) {
      console.error('[ticket-links]', e);
      return this.host.say(`${names} ${were} added, but ${nameOf(place.note)} could not be changed.`);
    }
    if (!there) this.host.say(`${names} ${were} added, but ${nameOf(place.note)} is gone.`);
    else if (!written) this.host.say(`${names} ${were} added. The line in ${nameOf(place.note)} has changed, so nothing was written there.`);
  }
}
