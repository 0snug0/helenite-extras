// A vault in a temp folder with editors, as Helenite's behave: a modify event during the write, `saving` set while a
// view saves, and an outside change replacing what an editor holds, typed or not.
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { History, type Notes, type Who } from '../src/history';
import { sameText } from '../src/lines';
import { HistoryStore } from '../src/store';

export class FakeView {
  saving = false;
  saved: string;
  data: string;
  constructor(readonly vault: FakeVault, readonly path: string) {
    this.data = this.saved = vault.disk(path);
  }
  get typed(): boolean {
    return !sameText(this.data, this.saved);
  }
  async save(): Promise<void> {
    if (this.data === this.saved) return;
    this.saving = true;
    this.saved = this.data;
    this.vault.write(this.path, this.data);
    this.saving = false;
  }
}

export class FakeVault implements Notes {
  readonly root = mkdtempSync(join(tmpdir(), 'nh-vault-'));
  readonly user = mkdtempSync(join(tmpdir(), 'nh-user-'));
  readonly store = new HistoryStore(join(this.user, 'note-history', 'v'));
  views: FakeView[] = [];
  now = Date.now();
  ticked = false;
  /** Runs just before a text is put back, for what happens at the worst moment. */
  beforeReplace: (() => void) | null = null;
  /** Finds the session behind a change. */
  who: Who = async () => null;
  readonly history = new History(this.store, this, () => undefined, () => this.now, 5, (path, times) => this.who(path, times));

  disk(path: string): string {
    return readFileSync(join(this.root, path), 'utf8');
  }
  put(path: string, text: string): void {
    writeFileSync(join(this.root, path), text);
  }
  stat(path: string) {
    const s = statSync(join(this.root, path));
    return { mtime: s.mtimeMs, size: s.size };
  }
  touch(path: string, time: number): void {
    utimesSync(join(this.root, path), time / 1000, time / 1000);
  }
  open(path: string): FakeView {
    const view = new FakeView(this, path);
    this.views.push(view);
    return view;
  }
  /** A change to a note, told of as the vault does; then the editors take it in. */
  write(path: string, text: string): void {
    this.put(path, text);
    const views = this.views.filter((v) => v.path === path);
    void this.history.saw({
      path,
      stat: this.stat(path),
      text: Promise.resolve(text),
      saving: views.some((v) => v.saving),
      ticked: this.ticked,
      typed: views.filter((v) => !v.saving && v.typed).map((v) => v.data),
    });
    for (const v of views) if (!v.saving) v.data = v.saved = text;
  }
  async type(view: FakeView, text: string): Promise<void> {
    view.data = text;
    await view.save();
    await this.settled();
  }
  async outside(path: string, text: string): Promise<void> {
    this.write(path, text);
    await this.settled();
  }
  async settled(): Promise<void> {
    await this.history.list('none.md').catch(() => undefined);
  }
  async changes(path: string) {
    return (await this.history.list(path)).changes;
  }
  async rows(path: string): Promise<string[]> {
    return (await this.changes(path)).map((c) => `${c.by} +${c.added} -${c.removed}`);
  }

  async read(path: string): Promise<string> {
    return this.disk(path);
  }
  async saveTyping(path: string): Promise<void> {
    for (const v of this.views) if (v.path === path && v.typed) await v.save();
  }
  async replace(path: string, expected: string, text: string): Promise<boolean> {
    const hook = this.beforeReplace;
    this.beforeReplace = null;
    hook?.();
    if (this.disk(path) !== expected || this.views.some((v) => v.path === path && v.typed)) return false;
    this.write(path, text);
    return true;
  }

  files(dir: string): string[] {
    return (readdirSync(dir, { recursive: true }) as string[]).sort();
  }
  remove(): void {
    rmSync(this.root, { recursive: true, force: true });
    rmSync(this.user, { recursive: true, force: true });
  }
}
