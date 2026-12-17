// Content script on reddit.com: sees a click, works out which post and action it was, and sends only metadata to the background.
import { classifyClick, closestPost, isCommentSubmit, isPostPage, postInPath, readPost } from './sites/reddit';
import type { PostAction } from '@helenite/usage-schema';

function send(post: Element | null, action: PostAction): void {
  const p = post ? readPost(post) : null;
  if (!p) return;
  chrome.runtime.sendMessage({ type: 'post', action, post: p }).catch(() => {});
}

// Capture phase: Reddit may stop the event before it bubbles. The vote state is read before Reddit changes it.
document.addEventListener(
  'click',
  (e) => {
    const path = e.composedPath();
    const hit = classifyClick(path);
    if (hit) return send(hit.post, hit.action);
    // A comment posted from a post's page: the composer is outside the post element.
    if (isCommentSubmit(path)) send(document.querySelector('shreddit-post, div.thing.link') ?? postInPath(path), 'comment');
  },
  true,
);

// Opening a post's page (including Reddit's in-page navigation) counts as an open; the background merges it with the click.
let lastPath = '';
function checkPage(): void {
  if (location.pathname === lastPath) return;
  lastPath = location.pathname;
  if (!isPostPage(location.pathname)) return;
  let tries = 0;
  const look = () => {
    const el = closestPost(document.querySelector('shreddit-post, div.thing.link'));
    if (el && readPost(el)) return send(el, 'open');
    if (++tries < 10) window.setTimeout(look, 500);
  };
  look();
}
checkPage();
window.setInterval(checkPage, 1000);
