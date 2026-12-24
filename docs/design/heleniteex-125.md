# Colours in code

Code in a note gets its colours in Reading view, as it already does while you edit. **To approve it, move its ticket to Up next.**

## Why

Notes now always open in Reading view (HELENITE-686), and there every code block is one flat colour: "Code blocks are coloured in the editor. Reading view shows them in one colour" (`docs/site/write/markdown.mdx`). Agents write plans and designs full of code. In this project and the Helenite one, 113 notes hold about 500 code blocks that name their language, most of them TypeScript. To read one comfortably you have to switch to editing.

## What changes

- A code block that names its language is coloured in Reading view.
- The colours are your theme's, the same ones the editor uses, in light and dark.
- A block with no language, or one the plugin does not know, stays as it is.
- The Copy button and the note's text do not change.

```mockup
title: A note with code, in Reading view
width: 760
height: 600
<style>.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}</style><div class="nt markdown-rendered"><h3>Reminders for the boat club</h3><p>One message the evening before, and none for a cancelled booking.</p><pre class="language-ts"><code class="language-ts"><span class="token comment">// One reminder, the evening before.</span>
<span class="token keyword">export</span> <span class="token keyword">async</span> <span class="token keyword">function</span> <span class="token function">remind</span><span class="token punctuation">(</span>booking<span class="token operator">:</span> Booking<span class="token punctuation">)</span> <span class="token punctuation">{</span>
  <span class="token keyword">const</span> hour <span class="token operator">=</span> <span class="token number">18</span><span class="token punctuation">;</span>
  <span class="token keyword">if</span> <span class="token punctuation">(</span>booking<span class="token punctuation">.</span>cancelled<span class="token punctuation">)</span> <span class="token keyword">return</span> <span class="token keyword">null</span><span class="token punctuation">;</span>
  <span class="token keyword">return</span> <span class="token function">send</span><span class="token punctuation">(</span>booking<span class="token punctuation">.</span>member<span class="token punctuation">,</span> <span class="token string">"Your boat is ready"</span><span class="token punctuation">,</span> <span class="token punctuation">{</span> at<span class="token operator">:</span> hour <span class="token punctuation">}</span><span class="token punctuation">)</span><span class="token punctuation">;</span>
<span class="token punctuation">}</span></code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre><p>To try it without sending anything:</p><pre class="language-bash"><code class="language-bash"><span class="token comment"># Send tonight's reminders by hand</span>
<span class="token function">pnpm</span> remind <span class="token parameter variable">--date</span> <span class="token number">2026</span>-06-12 --dry-run <span class="token operator">|</span> <span class="token function">grep</span> <span class="token string">"Heron"</span></code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre><p>What it reads:</p><pre class="language-json"><code class="language-json"><span class="token punctuation">{</span> <span class="token property">"boat"</span><span class="token operator">:</span> <span class="token string">"Heron"</span><span class="token punctuation">,</span> <span class="token property">"seats"</span><span class="token operator">:</span> <span class="token number">4</span><span class="token punctuation">,</span> <span class="token property">"out"</span><span class="token operator">:</span> <span class="token boolean">false</span> <span class="token punctuation">}</span></code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre><p>A block that names no language stays plain:</p><pre><code>remind: every evening at 18:00
skip:   cancelled bookings</code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre></div>
```

Look at the last block: with no language named, it stays plain.

```mockup
title: The same note in a side panel
width: 380
height: 710
<style>.nt{padding:var(--size-4-4)}.nt h3:first-child{margin-top:0}</style><div class="nt markdown-rendered"><h3>Reminders for the boat club</h3><p>One message the evening before, and none for a cancelled booking.</p><pre class="language-ts"><code class="language-ts"><span class="token comment">// One reminder, the evening before.</span>
<span class="token keyword">export</span> <span class="token keyword">async</span> <span class="token keyword">function</span> <span class="token function">remind</span><span class="token punctuation">(</span>booking<span class="token operator">:</span> Booking<span class="token punctuation">)</span> <span class="token punctuation">{</span>
  <span class="token keyword">const</span> hour <span class="token operator">=</span> <span class="token number">18</span><span class="token punctuation">;</span>
  <span class="token keyword">if</span> <span class="token punctuation">(</span>booking<span class="token punctuation">.</span>cancelled<span class="token punctuation">)</span> <span class="token keyword">return</span> <span class="token keyword">null</span><span class="token punctuation">;</span>
  <span class="token keyword">return</span> <span class="token function">send</span><span class="token punctuation">(</span>booking<span class="token punctuation">.</span>member<span class="token punctuation">,</span> <span class="token string">"Your boat is ready"</span><span class="token punctuation">,</span> <span class="token punctuation">{</span> at<span class="token operator">:</span> hour <span class="token punctuation">}</span><span class="token punctuation">)</span><span class="token punctuation">;</span>
<span class="token punctuation">}</span></code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre><p>To try it without sending anything:</p><pre class="language-bash"><code class="language-bash"><span class="token comment"># Send tonight's reminders by hand</span>
<span class="token function">pnpm</span> remind <span class="token parameter variable">--date</span> <span class="token number">2026</span>-06-12 --dry-run <span class="token operator">|</span> <span class="token function">grep</span> <span class="token string">"Heron"</span></code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre><p>What it reads:</p><pre class="language-json"><code class="language-json"><span class="token punctuation">{</span> <span class="token property">"boat"</span><span class="token operator">:</span> <span class="token string">"Heron"</span><span class="token punctuation">,</span> <span class="token property">"seats"</span><span class="token operator">:</span> <span class="token number">4</span><span class="token punctuation">,</span> <span class="token property">"out"</span><span class="token operator">:</span> <span class="token boolean">false</span> <span class="token punctuation">}</span></code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre><p>A block that names no language stays plain:</p><pre><code>remind: every evening at 18:00
skip:   cancelled bookings</code><button class="copy-code-button" type="button" aria-label="Copy" title="Copy"><svg class="svg-icon lucide-copy" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></pre></div>
```

Look at the long lines: they wrap, and Copy sits over the top right corner, both as today.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Colours | The theme's own code colours | A set of colour schemes to choose from |
| Languages | TypeScript, JavaScript, JSX and TSX, JSON, YAML, TOML, Bash, CSS, HTML and XML, Markdown, Python, SQL, Swift, Go, Rust | Every language there is, which makes the plugin many times larger |
| Language name on the block | Not shown | A label in the corner, next to Copy |
| Very long blocks | Over 2,000 lines stay plain, so a note never opens slowly | Colouring everything |
| Empty | An empty block looks as it does now | A placeholder |
| Settings | None. Turn the plugin off to stop it | A switch for each language |

## Where it is built

A plugin in this repository, `catalog/plugins/code-colours`. Checked in the code:

- `registerMarkdownPostProcessor` hands over each drawn part of a note; Ticket links and Pictures in notes use it. A block arrives as `pre > code.language-ts` (`packages/markdown-render/src/render.ts` in the helenite repository).
- The base theme already has rules for `.token.keyword`, `.token.string` and the rest, marked "Prism in reading view" (`packages/base-theme/css/04-markdown.css`). Nothing makes those marks today: Helenite's `loadPrism` returns an empty stand-in (`packages/obsidian-api/src/core/loaders.ts`).
- [Prism](https://github.com/PrismJS/prism) 1.30 (MIT) makes exactly those marks. The mockups above are its real output. It is packed into the plugin, as Diagrams packs Mermaid, and nothing is loaded from the web.

## Not in the first version

Line numbers, marked lines, coloured `diff` blocks, code in an agent's chat, and a ticket's own docs, where Helenite runs no plugin code of this kind.
