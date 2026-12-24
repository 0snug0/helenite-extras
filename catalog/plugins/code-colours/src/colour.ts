// Colours `pre > code.language-*` in place. The code is rebuilt as text nodes and spans, never as HTML, so its text stays
// exactly what it was (Copy reads it) and markup inside code stays text.
import type { TokenStream } from 'prismjs/components/prism-core';
import Prism from './prism';

export const MAX_LINES = 2000;
/** A minified file is one very long line: the line limit alone would not stop it slowing a note. */
export const MAX_CHARS = 200_000;

const LANGUAGES: Record<string, string> = {
  typescript: 'typescript', ts: 'typescript',
  javascript: 'javascript', js: 'javascript',
  jsx: 'jsx', tsx: 'tsx',
  json: 'json', jsonc: 'json',
  yaml: 'yaml', yml: 'yaml',
  toml: 'toml',
  bash: 'bash', sh: 'bash', shell: 'bash', zsh: 'bash',
  css: 'css',
  html: 'markup', xml: 'markup', svg: 'markup', markup: 'markup',
  markdown: 'markdown', md: 'markdown',
  python: 'python', py: 'python',
  sql: 'sql', swift: 'swift', go: 'go', rust: 'rust',
};

const MARK = 'data-code-colours';

function languageOf(code: Element): string | undefined {
  const name = /(?:^|\s)language-(\S+)/i.exec(code.className)?.[1].toLowerCase();
  return name && Object.hasOwn(LANGUAGES, name) ? LANGUAGES[name] : undefined;
}

function tooLong(text: string): boolean {
  // The newline a block ends with is not a line of its own.
  return text.length > MAX_CHARS || text.replace(/\n$/, '').split('\n').length > MAX_LINES;
}

function append(parent: Node, stream: TokenStream): void {
  const doc = parent.ownerDocument!;
  if (typeof stream === 'string') parent.appendChild(doc.createTextNode(stream));
  else if (Array.isArray(stream)) for (const part of stream) append(parent, part);
  else {
    const span = doc.createElement('span');
    span.className = ['token', stream.type, ...[stream.alias ?? []].flat()].join(' ');
    append(span, stream.content);
    parent.appendChild(span);
  }
}

function colourBlock(code: HTMLElement): void {
  const language = languageOf(code);
  // An element inside means it is coloured already, or was written as HTML: leave its markup as it is.
  if (!language || code.firstElementChild) return;
  const text = code.textContent ?? '';
  if (!text || tooLong(text)) return;
  const grammar = Prism.languages[language];
  const env = { code: text, grammar, language, tokens: [] as ReturnType<typeof Prism.tokenize> };
  env.tokens = Prism.tokenize(text, grammar);
  // JSX marks the text between tags in this hook.
  Prism.hooks.run('after-tokenize', env);
  const fragment = code.ownerDocument.createDocumentFragment();
  const holder = code.ownerDocument.createElement('span');
  append(holder, env.tokens);
  fragment.append(...Array.from(holder.childNodes));
  code.replaceChildren(fragment);
  code.setAttribute(MARK, '');
}

export function colour(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('pre > code[class*="language-" i]').forEach(colourBlock);
}

/** Back to plain text, when the plugin is turned off. */
export function uncolour(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(`code[${MARK}]`).forEach((code) => {
    code.textContent = code.textContent;
    code.removeAttribute(MARK);
  });
}
