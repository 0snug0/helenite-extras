// The HTML of a message, made safe to show. Mail is hostile and this app has Node, so three things stand in its way, and each
// is enough against scripts alone: the frame is sandboxed (no scripts, no same origin), its policy loads nothing, and what
// could run, load or navigate is taken out here. The HTML is only ever put in that frame, never in the app's own page.

/** Popups, so that a link can open: Helenite hands web and mail links to the system and opens none itself. */
export const SANDBOX = 'allow-popups allow-popups-to-escape-sandbox';

const policy = (pictures: boolean) =>
  `default-src 'none'; style-src 'unsafe-inline'; img-src data:${pictures ? ' https: http:' : ''}; form-action 'none'; base-uri 'none'`;

/** What runs, loads, navigates, or changes the page's rules. */
const DROP = 'script, meta, base, link, title, iframe, frame, frameset, object, embed, applet, portal, template, audio, video, set, animate, animateMotion, animateTransform';
const ATTRIBUTES = new Set(['action', 'formaction', 'ping', 'srcdoc', 'autofocus', 'target', 'download', 'manifest']);
const LINK = new Set(['http:', 'https:', 'mailto:']);
const REMOTE = /^\s*(?:https?:)?\/\//i;
const REMOTE_IN_LIST = /(?:^|[\s,])(?:https?:)?\/\//i;
const REMOTE_IN_CSS = /(?:url\(|image-set\(|@import)\s*["']?\s*(?:https?:)?\/\//i;
/** Mail that sets any colour expects white paper under it. */
const COLOURS = /\b(?:bgcolor|background(?:-color)?|color)\s*[=:]/i;

export interface Theme {
  dark: boolean;
  text: string;
  background: string;
  link: string;
  font: string;
  size: string;
}

export interface FrameOptions {
  html: string;
  /** Loads pictures from the internet. Their senders then see that the message was opened. */
  pictures: boolean;
  /** Pictures inside the message, by Content-ID, as `data:` addresses. */
  inline: ReadonlyMap<string, string>;
  theme: Theme;
}

export interface FrameDocument {
  srcdoc: string;
  /** It names pictures on the internet. */
  remote: boolean;
  /** The Content-IDs it shows: those are not attachments. */
  used: Set<string>;
}

function address(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return LINK.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function cleanLink(a: Element): void {
  const url = address(a.getAttribute('href') ?? a.getAttribute('xlink:href') ?? '');
  a.removeAttribute('xlink:href');
  if (!url) return a.removeAttribute('href');
  a.setAttribute('href', url);
  a.setAttribute('target', '_blank');
  a.setAttribute('rel', 'noopener noreferrer');
  // Where it really goes, whatever its words say.
  a.setAttribute('title', url);
}

const safe = (css: string) => css.replace(/[<>{};]/g, '');

function style(t: Theme, paper: boolean): string {
  const colours = paper
    ? ':root { color-scheme: light; background: Canvas; color: CanvasText; }'
    : `:root { color-scheme: ${t.dark ? 'dark' : 'light'}; background: ${safe(t.background)}; color: ${safe(t.text)}; } a { color: ${safe(t.link)}; }`;
  return `${colours} body { margin: 0; padding: ${paper ? '0.75em' : '0'}; font: ${safe(t.size)} / 1.5 ${safe(t.font)}; overflow-wrap: break-word; } img { max-width: 100%; height: auto; } pre { white-space: pre-wrap; }`;
}

export function frameDocument({ html, pictures, inline, theme }: FrameOptions): FrameDocument {
  // A parsed document has no window: nothing in it runs or loads.
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const used = new Set<string>();
  let remote = false;
  doc.querySelectorAll(DROP).forEach((e) => e.remove());
  for (const e of doc.querySelectorAll('*')) {
    for (const { name, value } of [...e.attributes]) {
      if (/^on/i.test(name) || ATTRIBUTES.has(name.toLowerCase())) {
        e.removeAttribute(name);
        continue;
      }
      if (name === 'src' && /^\s*cid:/i.test(value)) {
        const id = contentId(value.trim().slice(4));
        const data = inline.get(id);
        if (data) {
          used.add(id);
          e.setAttribute(name, data);
        }
        continue;
      }
      const isLink = e.localName === 'a' || e.localName === 'area';
      if (!isLink && ['src', 'background', 'href', 'xlink:href', 'poster'].includes(name) && REMOTE.test(value)) {
        remote = true;
        // This page has no address of its own, so "//host" would be a file on this Mac.
        if (value.trim().startsWith('//')) e.setAttribute(name, `https:${value.trim()}`);
      }
      if ((name === 'srcset' && REMOTE_IN_LIST.test(value)) || (name === 'style' && REMOTE_IN_CSS.test(value))) remote = true;
    }
    if (e.localName === 'style' && REMOTE_IN_CSS.test(e.textContent ?? '')) remote = true;
    if (e.localName === 'a' || e.localName === 'area') cleanLink(e);
  }
  const styles = [...doc.head.querySelectorAll('style')].map((s) => s.outerHTML).join('');
  const body = doc.body?.outerHTML ?? '<body></body>';
  const paper = COLOURS.test(styles + body);
  // The policy comes before anything of the message.
  const head = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy(pictures)}"><meta name="referrer" content="no-referrer"><style>${style(theme, paper)}</style>`;
  return { srcdoc: `<!doctype html><html><head>${head}${styles}</head>${body}</html>`, remote, used };
}

/** A Content-ID as both its header and a `cid:` address name it. */
export function contentId(value: string): string {
  const id = value.trim().replace(/^<|>$/g, '');
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export function drawFrame(parent: HTMLElement, srcdoc: string): HTMLIFrameElement {
  const frame = parent.ownerDocument.createElement('iframe');
  // Both before it holds anything and before it is in the page.
  frame.setAttribute('sandbox', SANDBOX);
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.className = 'private-mail-frame';
  frame.title = 'Message';
  frame.srcdoc = srcdoc;
  parent.append(frame);
  return frame;
}
