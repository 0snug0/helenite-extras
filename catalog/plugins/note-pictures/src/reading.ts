// Reading view leaves a marked, empty place for each picture of the vault: this fills it.
import type { App, MarkdownPostProcessorContext } from 'obsidian';
import { PICTURE_EXTENSIONS } from './pick';

const decode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

function picture(app: App, el: HTMLElement, target: string, alt: string, sourcePath: string): HTMLElement | null {
  const path = target.split(/[#^|]/)[0]!;
  const file = app.metadataCache.getFirstLinkpathDest(path, sourcePath);
  if (!file) return null;
  const img = el.ownerDocument.createElement('img');
  img.className = 'note-pictures-img';
  img.src = app.vault.getResourcePath(file);
  img.alt = !alt || /^\d+(x\d+)?$/.test(alt) ? file.name : alt;
  return img;
}

function missing(el: HTMLElement, target: string): void {
  el.classList.add('note-pictures-missing');
  el.textContent = `${target.split(/[#^|]/)[0]} could not be found`;
}

export function fillPictures(app: App, root: HTMLElement, ctx: MarkdownPostProcessorContext): void {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('span.internal-embed.image-embed'))) {
    const target = el.getAttribute('src');
    if (!target || el.querySelector('img') || el.classList.contains('note-pictures-missing')) continue;
    const img = picture(app, el, target, el.getAttribute('alt') ?? '', ctx.sourcePath);
    el.classList.add('is-loaded');
    if (img) el.appendChild(img);
    else missing(el, target);
  }
  // `![](folder/a.png)`, which a vault set to markdown links writes: the path is the vault's, not the page's.
  for (const el of Array.from(root.querySelectorAll<HTMLImageElement>('img'))) {
    const src = el.getAttribute('src') ?? '';
    if (!src || /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) continue;
    const target = decode(src);
    if (!PICTURE_EXTENSIONS.includes(target.split(/[?#]/)[0]!.split('.').pop()!.toLowerCase())) continue;
    const img = picture(app, el, target, el.getAttribute('alt') ?? '', ctx.sourcePath);
    if (img) el.replaceWith(img);
    else {
      const span = el.ownerDocument.createElement('span');
      missing(span, target);
      el.replaceWith(span);
    }
  }
}
