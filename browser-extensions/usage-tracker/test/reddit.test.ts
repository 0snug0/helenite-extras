import { beforeEach, describe, expect, it } from 'vitest';
import { classifyClick, isCommentSubmit, isPostPage, readPost } from '../src/sites/reddit';
import { NEW_POST, NSFW_LINK_POST, OLD_POST } from './fixtures';

/** The composed path of a click on the element with this id. */
function clickPath(id: string): EventTarget[] {
  let path: EventTarget[] = [];
  const el = document.getElementById(id)!;
  el.addEventListener('click', (e) => ((path = e.composedPath()), e.preventDefault()), { once: true });
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, cancelable: true }));
  return path;
}
const action = (id: string) => classifyClick(clickPath(id))?.action ?? null;

describe('new Reddit', () => {
  beforeEach(() => void (document.body.innerHTML = NEW_POST + NSFW_LINK_POST));
  it('reads post metadata', () => {
    expect(readPost(document.querySelector('#t3_abc123, shreddit-post')!)).toEqual({
      id: 't3_abc123', title: 'Why does my sourdough collapse?', path: '/r/Breadit/comments/abc123/why_does_my_sourdough_collapse/', sub: 'Breadit',
      author: 'loafer', flair: 'Question', ptype: 'text', linkDomain: 'self.Breadit', nsfw: undefined, score: 2100, comments: 341,
    });
    expect(readPost(document.querySelectorAll('shreddit-post')[1])).toMatchObject({ ptype: 'link', linkDomain: 'github.com', nsfw: true, sub: 'programming' });
  });
  it('tells votes, unvotes, save, share and open', () => {
    expect(action('up')).toBe('upvote');
    expect(action('down')).toBe('downvote');
    expect(action('upOn')).toBe('unvote');
    expect(action('saveText')).toBe('save');
    expect(action('share')).toBe('share');
    expect(classifyClick(clickPath('up'))?.post.id).toBe('t3_abc123');
    const title = document.querySelector('[slot="title"]')!;
    title.id = 'title';
    expect(action('title')).toBe('open');
  });
  it('ignores clicks outside a post', () => {
    document.body.insertAdjacentHTML('beforeend', '<button id="elsewhere">Save</button>');
    expect(action('elsewhere')).toBeNull();
  });
});

describe('old Reddit', () => {
  beforeEach(() => void (document.body.innerHTML = OLD_POST));
  it('reads post metadata', () => {
    expect(readPost(document.querySelector('.thing')!)).toEqual({
      id: 't3_old1', title: 'How do I learn Rust fast', path: '/r/learnprogramming/comments/old1/how_do_i_learn_rust_fast/', sub: 'learnprogramming',
      author: 'newbie', flair: 'Discussion', ptype: 'text', linkDomain: undefined, nsfw: undefined, score: 640, comments: 55,
    });
  });
  it('tells arrows, save, title and comments', () => {
    expect(action('oldUp')).toBe('upvote');
    expect(action('oldDown')).toBe('downvote');
    expect(action('oldUpOn')).toBe('unvote');
    expect(action('oldSave')).toBe('save');
    expect(action('oldTitle')).toBe('open');
    expect(action('oldComments')).toBe('open');
  });
});

describe('comments and pages', () => {
  it('sees a comment made without reading its text', () => {
    document.body.innerHTML = '<shreddit-composer><form><textarea id="t">secret draft</textarea><button type="submit" id="go">Comment</button></form></shreddit-composer>';
    expect(isCommentSubmit(clickPath('go'))).toBe(true);
    expect(isCommentSubmit(clickPath('t'))).toBe(false);
  });
  it('knows a post page', () => {
    expect(isPostPage('/r/a/comments/abc123/title/')).toBe(true);
    expect(isPostPage('/r/a/')).toBe(false);
  });
});
