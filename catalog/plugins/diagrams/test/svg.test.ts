import { expect, test } from 'vitest';
import { readSvg } from '../src/svg';
import { fontNames, readable } from '../src/theme';

// Mermaid does not write these today. They must not get through if a later version does.
test('takes out anything that runs or loads, whoever wrote it', () => {
  const svg = readSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 20 10" onload="alert(1)">
    <style>* { background: url(https://web.test/a) }</style><script>alert(1)</script><foreignObject><p>x</p></foreignObject>
    <use xlink:href="https://web.test/b#x"/><use href="#ok"/><rect fill="url(#paint)" style="fill: url(https://web.test/c)" onclick="alert(1)"/>
    <image href="data:image/png;base64,AAAA"/><image href="data:image/svg+xml,x"/></svg>`)!;
  const text = svg.outerHTML;
  expect(text).not.toMatch(/web\.test|alert|svg\+xml|foreignObject/);
  expect(text).toContain('href="#ok"');
  expect(text).toContain('url(#paint)');
  expect(svg.querySelectorAll('image')).toHaveLength(1);
  expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual(['20', '10']);
});

test('leaves out a font name Mermaid would refuse the whole list for', () => {
  expect(fontNames('??, "Inter", ui-sans-serif, "Segoe UI"')).toBe('"Inter", ui-sans-serif, "Segoe UI"');
  expect(fontNames('??')).toBe('sans-serif');
});

test('picks the text colour that reads best on a colour', () => {
  expect(readable('#7852c4', ['#111111', '#ffffff'])).toBe('#ffffff');
  expect(readable('#f0d060', ['#111111', '#ffffff'])).toBe('#111111');
});
