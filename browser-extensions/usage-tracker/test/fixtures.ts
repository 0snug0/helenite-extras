// Small saved fragments of Reddit pages. They hold only attribute metadata and titles, no post bodies.
export const NEW_POST = `
<shreddit-post id="t3_abc123" post-title="Why does my sourdough collapse?" subreddit-prefixed-name="r/Breadit" author="loafer"
  score="2100" comment-count="341" post-type="text" permalink="/r/Breadit/comments/abc123/why_does_my_sourdough_collapse/" domain="self.Breadit">
  <span slot="post-flair">Question</span>
  <a slot="full-post-link" href="/r/Breadit/comments/abc123/why_does_my_sourdough_collapse/"><span slot="title">Why does my sourdough collapse?</span></a>
  <div class="actions">
    <button id="up" upvote aria-pressed="false" aria-label="Upvote"></button>
    <button id="down" downvote aria-pressed="false" aria-label="Downvote"></button>
    <button id="upOn" upvote aria-pressed="true" aria-label="Upvote"></button>
    <button id="save" aria-label="Save"><span id="saveText">Save</span></button>
    <button id="share">Share</button>
  </div>
</shreddit-post>`;

export const NSFW_LINK_POST = `
<shreddit-post id="t3_zzz9" post-title="Hot take: tabs beat spaces" subreddit-prefixed-name="r/programming" author="dev" score="88"
  comment-count="12" post-type="link" domain="github.com" nsfw permalink="/r/programming/comments/zzz9/hot_take/"></shreddit-post>`;

export const OLD_POST = `
<div class="thing link" data-fullname="t3_old1" data-subreddit="learnprogramming" data-author="newbie" data-score="640"
  data-comments-count="55" data-domain="self.learnprogramming" data-type="link" data-permalink="/r/learnprogramming/comments/old1/how_do_i_learn_rust_fast/">
  <div class="arrow up" id="oldUp"></div><div class="arrow down" id="oldDown"></div><div class="arrow upmod" id="oldUpOn"></div>
  <p class="title"><a class="title" id="oldTitle" href="/r/learnprogramming/comments/old1/how_do_i_learn_rust_fast/?utm_source=x">How do I learn Rust fast</a>
    <span class="linkflairlabel">Discussion</span></p>
  <ul class="flat-list"><li class="save-button"><a id="oldSave">save</a></li><li><a class="comments" id="oldComments" href="/r/learnprogramming/comments/old1/x/">55 comments</a></li></ul>
</div>`;
