import { describe, expect, it } from 'vitest';
import { colour, MAX_CHARS, MAX_LINES, uncolour } from '../src/colour';

const block = (lang: string | null, text: string) => {
  const el = document.createElement('div');
  const code = el.appendChild(document.createElement('pre')).appendChild(document.createElement('code'));
  if (lang !== null) code.className = `language-${lang}`;
  code.textContent = text;
  return { el, code };
};
const marks = (lang: string | null, text: string) => {
  const { el, code } = block(lang, text);
  colour(el);
  expect(code.textContent).toBe(text);
  return code.querySelectorAll('.token').length;
};

describe('colour', () => {
  it('knows each language and the names people write, in any case', () => {
    const samples: Record<string, string> = {
      typescript: 'const a: number = 1;', ts: 'let a = "b"', TS: 'let a = 1', javascript: 'return 1;', js: 'return 1;',
      jsx: '<a b="c">d</a>', tsx: '<a b={1}>d</a>', json: '{"a": 1}', jsonc: '// a\n{"a": 1}', yaml: 'a: 1', yml: 'a: 1',
      toml: 'a = 1', bash: 'echo "a"', sh: 'echo "a"', zsh: 'echo "a"', css: 'a { color: red; }', html: '<p>a</p>',
      xml: '<a/>', markdown: '# a', md: '**a**', python: 'def a(): pass', py: 'x = 1', sql: 'SELECT 1;',
      swift: 'let a = 1', go: 'func a() {}', rust: 'fn a() {}',
    };
    for (const [lang, text] of Object.entries(samples)) expect(marks(lang, text), lang).toBeGreaterThan(0);
  });

  it('keeps the text exactly, and markup in code stays text', () => {
    const text = 'const x = "<img src=x onerror=alert(1)> &amp; \u00a0";\n\t// </code></pre>\n';
    for (const lang of ['ts', 'html', 'md', 'jsx']) {
      const { el, code } = block(lang, text);
      colour(el);
      expect(code.textContent, lang).toBe(text);
      expect(el.querySelector('img'), lang).toBeNull();
    }
  });

  it('leaves unknown, unnamed, empty and very long blocks alone', () => {
    expect(marks(null, 'const a = 1')).toBe(0);
    expect(marks('diff', '+ a')).toBe(0);
    expect(marks('constructor', 'a = 1')).toBe(0);
    expect(marks('ts', '')).toBe(0);
    expect(marks('ts', 'a = 1\n'.repeat(MAX_LINES + 1))).toBe(0);
    expect(marks('ts', 'a = 1\n'.repeat(MAX_LINES))).toBeGreaterThan(0);
    expect(marks('json', `[${'1,'.repeat(MAX_CHARS / 2)}1]`)).toBe(0);
    // It colours MAX_LINES for real, which a busy CI machine does in more than the default 5 s.
  }, 30_000);

  it('leaves other elements, markup written as HTML and inline code alone', () => {
    const el = document.createElement('div');
    el.innerHTML = '<div class="block-language-ts"><code class="language-ts">const a</code></div><p><code class="language-ts">const b</code></p><pre><code class="language-ts"><b>const</b> c</code></pre>';
    const before = el.innerHTML;
    colour(el);
    expect(el.innerHTML).toBe(before);
  });

  it('colours once, and goes back to plain text', () => {
    const { el, code } = block('ts', 'const a = 1;');
    const plain = el.textContent;
    colour(el);
    const once = code.innerHTML;
    colour(el);
    expect(code.innerHTML).toBe(once);
    uncolour(el);
    expect(code.children).toHaveLength(0);
    expect(el.textContent).toBe(plain);
  });
});
