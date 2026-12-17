// The Reddit adapter: reads post metadata from the page and tells which action a click was. It is the one place that knows
// Reddit's markup (new Reddit's <shreddit-post> and old Reddit's div.thing), so it is the part that needs upkeep when that changes.
// It reads attributes and short labels only, never a post body or comment text.
import type { PostAction, PostType } from '@helenite/usage-schema';

export interface RedditPost {
  id: string;
  title: string;
  path: string;
  sub?: string;
  author?: string;
  flair?: string;
  ptype?: PostType;
  linkDomain?: string;
  nsfw?: boolean;
  score?: number;
  comments?: number;
}

const POST_SELECTOR = 'shreddit-post, div.thing.link, div.thing[data-type="link"]';
const num = (v: string | null | undefined): number | undefined => {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
const clean = (s: string | null | undefined): string | undefined => (s && s.trim() ? s.trim().replace(/^[ur]\//, '') : undefined);
const TYPES: Record<string, PostType> = { text: 'text', self: 'text', link: 'link', image: 'image', video: 'video', gallery: 'gallery', poll: 'poll', crosspost: 'crosspost', 'rtjson': 'text' };

/** The path of a permalink, without host, query or hash. */
const pathOf = (href: string | null | undefined): string => {
  if (!href) return '/';
  try {
    return new URL(href, 'https://www.reddit.com').pathname;
  } catch {
    return '/';
  }
};

/** The element that is the post, when `node` is it or inside it. */
export function closestPost(node: Element | null): Element | null {
  return node?.closest?.(POST_SELECTOR) ?? null;
}

/** The post element in a click's composed path (it crosses shadow roots, which new Reddit uses). */
export function postInPath(path: EventTarget[]): Element | null {
  for (const n of path) if (n instanceof Element && n.matches?.(POST_SELECTOR)) return n;
  return null;
}

/** Post metadata from a post element, or null when it has no id or title. */
export function readPost(el: Element): RedditPost | null {
  const isNew = el.localName === 'shreddit-post';
  const get = (a: string) => el.getAttribute(a);
  if (isNew) {
    const id = get('id') ?? get('post-id');
    const title = get('post-title');
    if (!id || !title) return null;
    const flair = el.querySelector('[slot="post-flair"]')?.textContent;
    return {
      id: id.startsWith('t3_') ? id : `t3_${id}`,
      title,
      path: pathOf(get('permalink')),
      sub: clean(get('subreddit-prefixed-name') ?? get('subreddit-name')),
      author: clean(get('author')),
      flair: clean(flair),
      ptype: TYPES[get('post-type') ?? ''] ?? 'other',
      linkDomain: get('domain') || undefined,
      nsfw: el.hasAttribute('nsfw') || get('is-nsfw') === 'true' || undefined,
      score: num(get('score')),
      comments: num(get('comment-count')),
    };
  }
  const id = get('data-fullname');
  const title = el.querySelector('a.title')?.textContent?.trim();
  if (!id || !title) return null;
  const domain = get('data-domain');
  return {
    id,
    title,
    path: pathOf(get('data-permalink')),
    sub: clean(get('data-subreddit')),
    author: clean(get('data-author')),
    flair: clean(el.querySelector('.linkflairlabel')?.textContent),
    ptype: domain?.startsWith('self.') ? 'text' : TYPES[get('data-type') ?? ''] ?? 'link',
    linkDomain: domain && !domain.startsWith('self.') ? domain : undefined,
    nsfw: get('data-nsfw') === 'true' || undefined,
    score: num(get('data-score')),
    comments: num(get('data-comments-count')),
  };
}

const label = (n: Element): string => (n.getAttribute('aria-label') ?? n.textContent ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** The action a click on `path` was, with the post it was on; null when it was neither. Looks at what the control was before the click. */
export function classifyClick(path: EventTarget[]): { post: Element; action: PostAction } | null {
  const post = postInPath(path);
  if (!post) return null;
  for (const n of path) {
    if (!(n instanceof Element)) continue;
    if (n === post) break;
    // New Reddit vote buttons carry `upvote` / `downvote` attributes; aria-pressed is the state before this click.
    if (n.hasAttribute('upvote')) return { post, action: n.getAttribute('aria-pressed') === 'true' ? 'unvote' : 'upvote' };
    if (n.hasAttribute('downvote')) return { post, action: n.getAttribute('aria-pressed') === 'true' ? 'unvote' : 'downvote' };
    // Old Reddit arrows: `.up` becomes `.upmod` once voted.
    if (n.classList.contains('arrow')) {
      if (n.classList.contains('upmod') || n.classList.contains('downmod')) return { post, action: 'unvote' };
      return { post, action: n.classList.contains('up') ? 'upvote' : 'downvote' };
    }
    if (n.matches('a, button, [role="menuitem"], [role="button"]')) {
      const l = label(n);
      if (l === 'save' || l === 'save post') return { post, action: 'save' };
      if (l === 'unsave' || l === 'remove from saved') return { post, action: 'unsave' };
      if (l === 'share' || l === 'share post') return { post, action: 'share' };
      if (l === 'hide' || l === 'hide post') return { post, action: 'hide' };
      if (n.getAttribute('type') === 'submit' && l === 'comment') return { post, action: 'comment' };
      if (n.matches('a.title, a.comments, [slot="title"], [slot="full-post-link"], a[data-click-id="body"], [slot="comments-link"]')) return { post, action: 'open' };
      if (n.tagName === 'A' && /\/comments\//.test(n.getAttribute('href') ?? '')) return { post, action: 'open' };
    }
  }
  return null;
}

/** A comment button pressed on the page of a post: the composer is outside the post element on new Reddit. */
export function isCommentSubmit(path: EventTarget[]): boolean {
  let button = false;
  let composer = false;
  for (const n of path) {
    if (!(n instanceof Element)) continue;
    if (n.matches('button[type="submit"]') && label(n) === 'comment') button = true;
    if (n.matches('shreddit-composer, comment-composer-host, form.usertext, .commentarea .usertext')) composer = true;
  }
  return button && composer;
}

/** True when the page shows a single post (its permalink page). */
export const isPostPage = (pathname: string): boolean => /\/comments\/[a-z0-9]+/i.test(pathname);
