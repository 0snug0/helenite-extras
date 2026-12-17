// Reads and deletes the extension's files in the vault folder. The files are the store; nothing is cached on disk.
import { CONFIG_FILE, USAGE_FOLDER, dayOfFile, matchesSite, parseConfig, parseEvent, parseEvents, serializeConfig, type UsageConfig, type UsageEvent } from '@helenite/usage-schema';

/** The part of the vault adapter this store uses (Obsidian's DataAdapter has all of it). */
export interface FileAdapter {
  exists(path: string): Promise<boolean>;
  list(path: string): Promise<{ files: string[]; folders: string[] }>;
  read(path: string): Promise<string>;
  write(path: string, data: string): Promise<void>;
  remove(path: string): Promise<void>;
  mkdir(path: string): Promise<void>;
}

export interface Loaded {
  events: UsageEvent[];
  config: UsageConfig;
  /** False until the extension has written a first file into the folder. */
  hasData: boolean;
}

const baseName = (p: string) => p.slice(p.lastIndexOf('/') + 1);

export class UsageStore {
  constructor(private fs: FileAdapter, private folder = USAGE_FOLDER) {}

  private path(name: string): string {
    return `${this.folder}/${name}`;
  }

  private async eventFiles(): Promise<string[]> {
    if (!(await this.fs.exists(this.folder))) return [];
    return (await this.fs.list(this.folder)).files.filter((f) => dayOfFile(baseName(f))).sort();
  }

  async loadConfig(): Promise<UsageConfig> {
    const p = this.path(CONFIG_FILE);
    return parseConfig((await this.fs.exists(p)) ? await this.fs.read(p) : null);
  }

  /** Writes `_config.json`, which the extension re-reads on its next flush. */
  async saveConfig(config: UsageConfig): Promise<UsageConfig> {
    if (!(await this.fs.exists(this.folder))) await this.fs.mkdir(this.folder);
    const next = { ...config, updated: Date.now() };
    await this.fs.write(this.path(CONFIG_FILE), serializeConfig(next));
    return next;
  }

  async load(): Promise<Loaded> {
    const files = await this.eventFiles();
    const events: UsageEvent[] = [];
    for (const f of files) events.push(...parseEvents(await this.fs.read(f)));
    return { events, config: await this.loadConfig(), hasData: files.length > 0 };
  }

  /** Drops every line `drop` says yes to from every file, and removes a file left empty. Returns how many lines went. */
  private async removeWhere(drop: (e: UsageEvent) => boolean): Promise<number> {
    let removed = 0;
    for (const f of await this.eventFiles()) {
      const lines = (await this.fs.read(f)).split('\n').filter((l) => l.trim());
      // A line that is not an event is junk; rewriting the file drops it too.
      const keep = lines.filter((l) => {
        const e = parseEvent(l);
        return e && !drop(e);
      });
      if (keep.length === lines.length) continue;
      removed += lines.filter((l) => parseEvent(l)).length - keep.length;
      if (keep.length) await this.fs.write(f, keep.join('\n') + '\n');
      else await this.fs.remove(f);
    }
    return removed;
  }

  deleteSite(domain: string): Promise<number> {
    return this.removeWhere((e) => matchesSite(e.domain, domain));
  }

  /** Everything from a day before `cutoff` (YYYY-MM-DD). */
  deleteBefore(cutoff: string): Promise<number> {
    return this.removeWhere((e) => e.day < cutoff);
  }

  deleteAll(): Promise<number> {
    return this.removeWhere(() => true);
  }
}
