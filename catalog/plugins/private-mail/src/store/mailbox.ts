// This project's mail, for every part of the plugin: where it is kept, whether this project is the one that fetches, and news
// of changes.
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MailStore } from './db';
import { claimHome, homeOf, projectAt, type Home } from './home';
import type { Relay } from './types';

export interface Places {
  /** `~/.helenite`. */
  userRoot: string;
  /** The project's folder. */
  base: string;
  /** `.helenite`. */
  configDir: string;
}

export class Mailbox {
  /** Null: no mail was ever kept in this project, or `error` says why it cannot be opened. */
  store: MailStore | null = null;
  error = '';
  private listeners = new Set<() => void>();
  private arrivals = new Set<(id: string) => void>();

  constructor(private places: Places, public relay: Relay) {
    // A project that is no longer the one keeps the mail it has.
    if (this.home().state === 'here' || existsSync(this.file())) this.open();
  }

  private folder(): string {
    return join(this.places.base, this.places.configDir, 'private-mail');
  }

  private file(): string {
    return join(this.folder(), 'mail.db');
  }

  private open(): void {
    if (this.store) return;
    try {
      mkdirSync(this.folder(), { recursive: true });
      chmodSync(this.folder(), 0o700);
      const ignore = join(this.folder(), '.gitignore');
      if (!existsSync(ignore)) writeFileSync(ignore, '*\n');
      this.store = new MailStore(this.file(), () => this.emit());
      this.error = '';
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      console.error('private-mail: the mail of this project cannot be opened', e);
    }
  }

  /** Which project fetches. Read each time, since another window can change it. */
  home(): Home {
    return homeOf(this.places.userRoot, projectAt(this.places.base, this.places.configDir));
  }

  /** Makes this the project that fetches. Mail that another project has stays there. */
  claim(): void {
    claimHome(this.places.userRoot, projectAt(this.places.base, this.places.configDir));
    this.open();
    this.emit();
  }

  /** Calls `cb` when mail, a mark on it or the state of the last check changed. Returns a function that stops it. */
  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  /**
   * Calls `cb` once for each message that was just saved here, and never for one that was here already. Ask for it before
   * `sync` is set up, or the first ones are missed. Returns a function that stops it.
   */
  onArrive(cb: (id: string) => void): () => void {
    this.arrivals.add(cb);
    return () => void this.arrivals.delete(cb);
  }

  /** For the fetcher: this message is new, and on the disk. */
  arrived(id: string): void {
    this.tell(this.arrivals, id);
  }

  private emit(): void {
    this.tell(this.listeners);
  }

  private tell<A extends unknown[]>(listeners: Set<(...args: A) => void>, ...args: A): void {
    for (const cb of [...listeners]) {
      try {
        cb(...args);
      } catch (e) {
        console.error('private-mail: a listener failed', e);
      }
    }
  }

  close(): void {
    this.listeners.clear();
    this.arrivals.clear();
    this.store?.close();
    this.store = null;
  }
}
