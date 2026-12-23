import { expect, test } from 'vitest';
import { drawDiagram, type Drawing } from '../src/engine';
import { mistakeText } from '../src/mistake';

// jsdom has no canvas: Mermaid then measures text with its own font tables.
HTMLCanvasElement.prototype.getContext = () => null;

const THEME = { background: '#ffffff', primaryColor: '#eeeeee', primaryTextColor: '#222222', fontFamily: 'sans-serif', fontSize: '13px' };
const draw = async (source: string): Promise<Drawing> => drawDiagram(source, THEME);
async function svgOf(source: string): Promise<SVGSVGElement> {
  const drawing = await draw(source);
  if (drawing.kind !== 'diagram') throw new Error(`${drawing.kind}: ${JSON.stringify(drawing)}`);
  return drawing.svg;
}
const FLOW = 'flowchart LR\n  A[Pick a date] --> B{Free?}\n';

test('draws a flowchart and a sequence diagram at their own size', async () => {
  for (const [source, word] of [[FLOW, 'Pick a date'], ['sequenceDiagram\n  Guest->>Kitchen: Any allergies?', 'Any allergies?']]) {
    const svg = await svgOf(source);
    expect(svg.textContent).toContain(word);
    expect(Number(svg.getAttribute('width'))).toBeGreaterThan(100);
    expect(Number(svg.getAttribute('height'))).toBeGreaterThan(30);
    expect(svg.getAttribute('style')).not.toContain('max-width');
  }
});

test('the same diagram twice shares no ids', async () => {
  const ids = (svg: SVGSVGElement) => [svg, ...Array.from(svg.querySelectorAll('[id]'))].map((el) => el.id);
  const [a, b] = [ids(await svgOf(FLOW)), ids(await svgOf(FLOW))];
  expect(a[0]).not.toBe('');
  expect(a.filter((id) => b.includes(id))).toEqual([]);
});

test('a mistake says its line, counted in the whole block, and leaves nothing in the page', async () => {
  const line = async (source: string) => {
    const drawing = await draw(source);
    return drawing.kind === 'mistake' ? mistakeText(drawing) : drawing.kind;
  };
  expect(await line('sequenceDiagram\n  Guest->Kitchen Any allergies?')).toBe('This diagram has a mistake on line 2.');
  expect(await line('---\ntitle: X\n---\n%% a note\nflowchart LR\n  A --> B\n  B --> [[[')).toBe('This diagram has a mistake on line 7.');
  expect(await line('no such kind')).toBe('This diagram has a mistake on line 1.');
  expect(await line(`flowchart LR\n${'  A --> B\n'.repeat(20000)}`)).toBe('This diagram is too big to draw.');
  expect(document.body.childElementCount).toBe(0);
  expect(document.head.childElementCount).toBe(0);
});

test('a diagram with nothing in it is empty', async () => {
  expect((await draw('flowchart LR')).kind).toBe('empty');
});

const SETTINGS = '%%{init: {"securityLevel":"loose","secure":[],"imageLabels":true,"linkSchemes":["javascript"],"themeCSS":"* { background: url(https://web.test/c) }","themeVariables":{"primaryColor":"url(https://web.test/v)"}}}%%\n';
const HOSTILE: Record<string, string> = {
  'a link on a box': `${FLOW}  click B "https://web.test/x" _blank`,
  'a script link': `${FLOW}  click A "javascript:alert(1)"`,
  'a callback': `${FLOW}  click A call alert(1)`,
  'a link in the text': FLOW + '  D["`[words](https://web.test/md)`"]',
  'a picture box': `${FLOW}  C@{ img: "https://web.test/p.png", label: "pic", w: 60, h: 60 }`,
  'a picture tag': `${FLOW}  X["<img src=https://web.test/a.png onerror=alert(1)>"]`,
  'a script tag': `${FLOW}  X["<script>alert(1)</script>"]`,
  'a participant link': 'sequenceDiagram\n  participant A\n  link A: Dash @ https://web.test/d\n  A->>A: hi',
};

for (const [name, source] of Object.entries(HOSTILE)) {
  for (const [how, settings] of [['', ''], [', with settings that ask for less safety', SETTINGS]]) {
    test(`takes out ${name}${how}`, async () => {
      const svg = await svgOf(settings + source);
      expect(svg.querySelectorAll('a, image, img, script, style, foreignObject, iframe')).toHaveLength(0);
      for (const el of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
        for (const attribute of Array.from(el.attributes)) {
          if (attribute.name.startsWith('xmlns')) continue;
          expect(attribute.name).not.toMatch(/^on|href|src/i);
          expect(attribute.value).not.toMatch(/web\.test|javascript:/);
        }
      }
    });
  }
}

test('keeps the words of a link', async () => {
  expect((await svgOf(HOSTILE['a link in the text'])).textContent).toContain('words');
  expect((await svgOf(HOSTILE['a link on a box'])).textContent).toContain('Free?');
});
