// Keeps an open canvas and its file in step. The file may be changed at any moment by an agent or by Obsidian, so what
// is on disk is read before every write, and the two are merged: nothing is written over unseen.
import { cardOf, parse, serialize, text, type Doc } from './format';
import { patchCard } from './edit';
import { merge } from './merge';

/** The file as the keeper reaches it. */
export interface Disk {
  read(): Promise<string>;
  write(source: string): Promise<void>;
}

/** Cards in the user's hand: the text each had when it was picked up. */
export type Held = ReadonlyMap<string, string>;

export interface Host {
  held(): Held;
  /** What is on disk was taken in: draw again. `copies` are cards whose text was written in both places. */
  onTaken(copies: string[]): void;
  /** The file cannot be read (or can again, with null). Nothing is written meanwhile. */
  onBroken(why: string | null): void;
}

export class Keeper {
  doc: Doc;
  /** The canvas as both sides last agreed on it, and the exact text it was read from or written as. */
  private base: Doc;
  private source: string;
  private why: string | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  /** A write of ours is under way: the file on disk may be half of it. */
  private writing = false;

  private constructor(source: string, private disk: Disk, private host: Host) {
    this.source = source;
    this.base = this.doc = parse(source);
  }

  /** Throws `Unreadable` when the file is not a canvas. */
  static open(source: string, disk: Disk, host: Host): Keeper {
    return new Keeper(source, disk, host);
  }

  get broken(): string | null {
    return this.why;
  }

  /** Something here is not in the file yet. */
  get dirty(): boolean {
    return this.doc !== this.base && this.output() !== this.source;
  }

  /** The file's text: exactly what was read, until something is changed. */
  output(): string {
    return this.doc === this.base ? this.source : serialize(this.doc);
  }

  /** Takes in what is on disk now, with the changes made here on top. */
  take(source: string): void {
    if (source === this.source) {
      if (this.why !== null) this.setBroken(null);
      return;
    }
    let theirs: Doc;
    try {
      theirs = parse(source);
      // A program that empties the file before it fills it: not a deletion of every card.
      if (!source.trim() && this.base.nodes.length) throw new Error('The file is empty.');
    } catch (e) {
      this.setBroken(e instanceof Error ? e.message : String(e));
      return;
    }
    const held = this.host.held();
    // For a card in hand, "before" is when it was picked up: a write made from an older copy of the file then changes
    // nothing in it, also when some of what was typed is already saved.
    let base = this.base;
    for (const [id, was] of held) {
      const card = cardOf(base, id);
      if (card && typeof card.text === 'string' && text(card, 'text') !== was) base = patchCard(base, id, { text: was });
    }
    const { doc, copies } = merge(base, this.doc, theirs, { held: new Set(held.keys()) });
    this.doc = doc;
    this.base = theirs;
    this.source = source;
    this.setBroken(null);
    this.host.onTaken(copies);
  }

  private setBroken(why: string | null): void {
    if (why === this.why) return;
    this.why = why;
    this.host.onBroken(why);
  }

  /** Writes what changed. Calls that come while it runs are one more round after it, so writes never cross. */
  save(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      try {
        do {
          this.again = false;
          await this.round();
        } while (this.again);
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private async round(): Promise<void> {
    if (!this.dirty) return;
    this.take(await this.disk.read());
    if (this.why !== null || !this.dirty) return;
    const [doc, out] = [this.doc, this.output()];
    this.writing = true;
    try {
      await this.disk.write(out);
    } finally {
      this.writing = false;
    }
    this.base = doc;
    this.source = out;
    // Another program may have written while we did, and that change is not announced to us.
    this.take(await this.disk.read());
    if (this.dirty) this.again = true;
  }

  /** Saves at once, for a window that is closing: nothing that waits would finish. */
  flush(disk: { read(): string; write(source: string): void }): void {
    if (!this.dirty) return;
    const source = disk.read();
    let ours = false;
    if (this.writing) {
      try {
        ours = !source.trim();
        parse(source);
      } catch {
        ours = true;
      }
    }
    if (!ours) this.take(source);
    if (this.why !== null) return;
    disk.write(this.output());
  }
}
