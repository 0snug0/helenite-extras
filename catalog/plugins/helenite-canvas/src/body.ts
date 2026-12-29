// The inside of one card, drawn while the card is in sight. Unloading it stops what runs in it: an app's frame too.
import { Component, MarkdownRenderer, TFile, resolveSubpath, type App } from 'obsidian';
import { ui } from 'helenite';
import { drawable, setTask, text, type Card } from './format';
import { showsOf } from './kinds';

export interface BodyHost {
  app: App;
  /** The canvas's own path: links in a text card start from it. */
  path(): string;
  /** A task was ticked in a text card. */
  setText(id: string, value: string): void;
  openCard(id: string): void;
}

export class Body extends Component {
  private inner: Component | null = null;
  private turn = 0;

  constructor(private host: BodyHost, private el: HTMLElement, readonly card: Card) {
    super();
  }

  onload(): void {
    const { vault, metadataCache } = this.host.app;
    if (this.card.type === 'file') {
      const path = text(this.card, 'file');
      const mine = (f: { path: string }): void => void (f.path === path && this.draw());
      this.registerEvent(vault.on('create', mine));
      this.registerEvent(vault.on('delete', mine));
      if (showsOf(this.card) === 'note') this.registerEvent(metadataCache.on('changed', mine));
      else this.registerEvent(vault.on('modify', mine));
    }
    void this.draw();
  }

  onunload(): void {
    this.turn++;
    this.inner = null;
    this.el.replaceChildren();
  }

  private async draw(): Promise<void> {
    const turn = ++this.turn;
    const to = document.createElement('div');
    to.className = 'hcanvas-content';
    const inner = new Component();
    const scroll = this.el.scrollTop;
    const old = this.inner;
    this.inner = this.addChild(inner);
    // In the page before it is filled: an app's frame that is moved afterwards would start again.
    this.el.append(to);
    try {
      await this.fill(to, inner);
    } catch (e) {
      console.error('Canvas:', e);
      to.replaceChildren();
      ui.errorState(to, e instanceof Error ? e.message : String(e), undefined, { variant: 'inline' });
    }
    if (old) this.removeChild(old);
    if (turn !== this.turn) {
      // What was started after the card was stopped has no one to stop it: an app's frame, above all.
      inner.load();
      inner.unload();
      to.remove();
      return;
    }
    for (const other of Array.from(this.el.children)) if (other !== to) other.remove();
    this.el.scrollTop = scroll;
  }

  private async fill(to: HTMLElement, inner: Component): Promise<void> {
    const { card, host } = this;
    const shows = showsOf(card);
    if (shows === 'text' || shows === 'app') {
      const source = text(card, 'text');
      if (!source.trim()) return void ui.statusText(to, 'Double-click to write');
      await this.markdown(to, drawable(source), host.path(), inner);
      this.tasks(to, (n, done) => {
        const next = setTask(source, n, done);
        if (next !== null) host.setText(card.id, next);
      });
      return;
    }
    if (shows === 'link') {
      const url = text(card, 'url');
      if (/^https?:\/\//i.test(url)) to.createEl('a', { cls: 'external-link', text: url, href: url, attr: { target: '_blank', rel: 'noopener' } });
      else ui.statusText(to, url || 'This card has no address');
      return;
    }
    if (shows === 'unknown') return void ui.statusText(to, `Helenite cannot draw a “${card.type}” card. It is kept in the file.`);

    const path = text(card, 'file');
    const file = host.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return void ui.statusText(to, `${path || 'The file'} could not be found`);
    if (shows === 'note') return this.note(to, file, inner);
    if (shows === 'file') {
      ui.button(to, { text: 'Open', icon: 'arrow-up-right', onClick: () => host.openCard(card.id) });
      return;
    }
    const src = host.app.vault.getResourcePath(file);
    if (shows === 'image') {
      to.addClass('is-picture');
      const img = to.createEl('img', { attr: { src, alt: file.name, draggable: 'false' } });
      img.addEventListener('error', () => { to.replaceChildren(); ui.statusText(to, `${file.name} cannot be shown`); });
      return;
    }
    to.addClass('is-picture');
    const media = to.createEl(shows === 'video' ? 'video' : 'audio', { attr: { src, controls: '', preload: 'metadata' } });
    inner.register(() => media.pause());
  }

  private async note(to: HTMLElement, file: TFile, inner: Component): Promise<void> {
    const { app } = this.host;
    let source = await app.vault.cachedRead(file);
    const subpath = text(this.card, 'subpath');
    if (subpath) {
      const cache = app.metadataCache.getFileCache(file);
      const part = cache && resolveSubpath(cache, subpath);
      if (!part) return void ui.statusText(to, `${subpath.replace(/^#\^?/, '')} could not be found in ${file.basename}`);
      source = source.slice(part.start.offset, part.end?.offset ?? source.length);
    }
    if (!source.replace(/^---\n[\s\S]*?\n---/, '').trim()) return void ui.statusText(to, 'This note is empty');
    await this.markdown(to, source, file.path, inner);
    // In a part of a note the tasks cannot be counted from the top of the file.
    this.tasks(to, subpath ? null : (n, done) => void app.vault.process(file, (now) => setTask(now, n, done) ?? now));
  }

  private async markdown(to: HTMLElement, source: string, path: string, inner: Component): Promise<void> {
    const el = to.createDiv({ cls: 'markdown-rendered' });
    await MarkdownRenderer.render(this.host.app, source, el, path, inner);
  }

  private tasks(to: HTMLElement, tick: ((n: number, done: boolean) => void) | null): void {
    const boxes = Array.from(to.querySelectorAll<HTMLInputElement>('input.task-list-item-checkbox')).filter((b) => !b.closest('.internal-embed, [class*="block-language-"]'));
    boxes.forEach((box, n) => {
      if (tick) box.addEventListener('change', () => tick(n, box.checked));
      else box.disabled = true;
    });
  }
}
