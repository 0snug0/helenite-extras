// Reading view leaves a marked, empty place for each note embedded in a page: this draws the note there.
import {
  MarkdownRenderChild,
  MarkdownRenderer,
  resolveSubpath,
  setTooltip,
  Component,
  TFile,
  type App,
  type CachedMetadata,
  type MarkdownPostProcessorContext,
} from 'obsidian';
import { ui } from 'helenite';
import { cut, draws, parts, type Found } from './cut';

/** The notes around each place a note was drawn into, the page first. */
const chains = new WeakMap<HTMLElement, string[]>();

function chainAt(el: HTMLElement, sourcePath: string): string[] {
  for (let at: HTMLElement | null = el; at; at = at.parentElement) {
    const chain = chains.get(at);
    if (chain) return chain;
  }
  return [sourcePath];
}

/** The editor draws its own embeds, and runs the same post processors inside them. */
const inEditor = (el: HTMLElement): boolean => !!el.closest('.cm-editor, .cm-embed-block, .inline-embed');

/** The page waits for this before it is scrolled to a heading or a line, so what is drawn late cannot push that away. */
export async function fillEmbeds(app: App, root: HTMLElement, ctx: MarkdownPostProcessorContext): Promise<void> {
  if (inEditor(root)) return;
  const drawing: Promise<void>[] = [];
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('span.internal-embed:not(.image-embed)'))) {
    const src = el.getAttribute('src');
    if (!src || el.classList.contains('note-embeds')) continue;
    const { path } = parts(src);
    const file = path ? app.metadataCache.getFirstLinkpathDest(path, ctx.sourcePath) : app.vault.getAbstractFileByPath(ctx.sourcePath);
    // A PDF, a sound or a video is not a note, found or not.
    if (file instanceof TFile ? file.extension !== 'md' : /\.(?!md$)[a-z0-9]{1,5}$/i.test(path)) continue;
    el.classList.add('note-embeds', 'markdown-embed', 'is-loaded');
    const embed = new Embed(app, el, src, ctx.sourcePath, chainAt(root, ctx.sourcePath));
    ctx.addChild(embed);
    drawing.push(embed.draw());
  }
  await Promise.all(drawing);
}

/** One embed: drawn again when its note changes, until the page lets go of it. */
class Embed extends MarkdownRenderChild {
  private file: TFile | null = null;
  private body: Component | null = null;
  private turn = 0;

  constructor(
    private app: App,
    el: HTMLElement,
    private src: string,
    private sourcePath: string,
    private chain: string[],
  ) {
    super(el);
  }

  onload(): void {
    const { metadataCache, vault } = this.app;
    this.registerEvent(
      metadataCache.on('changed', (file, data, cache) => {
        // A note that was not there may have just been written.
        if (file === this.file || (!this.file && this.find() === file)) void this.draw(data, cache);
      }),
    );
    this.registerEvent(metadataCache.on('deleted', (file) => file === this.file && void this.draw()));
    this.registerEvent(vault.on('rename', (file) => file === this.file && void this.draw()));
  }

  private find(): TFile | null {
    const { path } = parts(this.src);
    const file = path ? this.app.metadataCache.getFirstLinkpathDest(path, this.sourcePath) : this.app.vault.getAbstractFileByPath(this.sourcePath);
    return file instanceof TFile ? file : null;
  }

  async draw(data?: string, cache?: CachedMetadata): Promise<void> {
    const turn = ++this.turn;
    const { path, subpath } = parts(this.src);
    const file = this.find();
    this.file = file;
    if (!file) return this.say(`${path} could not be found`);
    const name = file.basename;
    const part = subpath.startsWith('#^') ? '' : subpath.split('#').filter(Boolean).join(' › ');
    const title = part ? `${name} › ${part}` : name;
    if (!draws(this.chain, file.path)) return this.link(file.path + subpath, title);

    const text = data ?? (await this.app.vault.cachedRead(file));
    const meta = cache ?? this.app.metadataCache.getFileCache(file);
    if (turn !== this.turn) return;
    const found = subpath && meta ? (resolveSubpath(meta, subpath) as unknown as Found | null) : null;
    if (subpath && !found) return this.say(`${subpath.replace(/^#/, '').split('#').join(' › ')} could not be found in ${name}`);

    const el = this.clear();
    const head = el.createDiv({ cls: 'note-embeds-head' });
    const label = ui.statusText(head, title);
    setTooltip(label, title);
    ui.button(head, {
      variant: 'icon',
      icon: 'arrow-up-right',
      label: `Open ${name}`,
      onClick: () => void this.app.workspace.openLinkText(file.path + subpath, this.sourcePath),
    });

    const shown = cut(text, meta, found);
    if (!shown) {
      ui.statusText(el.createDiv(), 'This note is empty');
      return;
    }
    const content = el.createDiv({ cls: 'markdown-embed-content' });
    const target = content.createDiv({ cls: 'markdown-rendered' });
    // A link in here is this note's: the page around it must not open it a second time, from the wrong note.
    for (const type of ['click', 'mouseover']) content.addEventListener(type, stopAtLinks);
    chains.set(target, [...this.chain, file.path]);
    this.body = this.addChild(new Component());
    await MarkdownRenderer.render(this.app, shown, target, file.path, this.body);
    // A tick would be written to the note being read, not to this one.
    for (const box of Array.from(target.querySelectorAll<HTMLInputElement>('input.task-list-item-checkbox'))) box.disabled = true;
  }

  private clear(): HTMLElement {
    if (this.body) this.removeChild(this.body);
    this.body = null;
    this.containerEl.replaceChildren();
    return this.containerEl;
  }

  private say(words: string): void {
    ui.statusText(this.clear(), words);
  }

  private link(href: string, words: string): void {
    const a = this.clear().createEl('a', { cls: 'internal-link', text: words, href });
    a.setAttribute('data-href', href);
  }
}

function stopAtLinks(evt: Event): void {
  if ((evt.target as HTMLElement).closest?.('a.internal-link, a.tag')) evt.stopPropagation();
}
