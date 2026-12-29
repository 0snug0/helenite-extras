// Keeps the messages in the plugin's data.json, the same file for all projects.
import { readMessages, salvage, type Message } from './messages';

export interface Files {
  load(): Promise<unknown>;
  save(data: unknown): Promise<void>;
  /** The data file as it is on disk; null when there is none. */
  raw(): Promise<string | null>;
  /** Keeps a copy of a data file that cannot be read, before it is written over. */
  keep(raw: string): Promise<void>;
}

export class Store {
  private all: Message[] = [];
  /** The text of a damaged file not yet copied aside. */
  private damaged: string | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly files: Files) {}

  get messages(): readonly Message[] {
    return this.all;
  }

  /** Reads the file again: another project's window may have changed it. */
  load(): Promise<void> {
    return this.next(() => this.read());
  }

  change(to: (all: Message[]) => Message[]): Promise<void> {
    return this.next(async () => {
      await this.read();
      this.all = to(this.all);
      if (this.damaged !== null) await this.files.keep(this.damaged);
      this.damaged = null;
      await this.files.save({ messages: this.all });
    });
  }

  private async read(): Promise<void> {
    const data = await this.files.load();
    // The app answers null both for no file and for one that is no JSON.
    const raw = data == null ? await this.files.raw() : null;
    this.damaged = raw?.trim() ? raw : null;
    this.all = this.damaged === null ? readMessages(data) : salvage(this.damaged);
  }

  private next(job: () => Promise<void>): Promise<void> {
    const done = this.queue.then(job);
    this.queue = done.catch(() => {});
    return done;
  }
}
