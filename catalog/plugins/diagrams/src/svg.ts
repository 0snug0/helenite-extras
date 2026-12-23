// Reads Mermaid's SVG text in a document of its own, where nothing loads, and takes out what leads to the web. Only then
// does it go into the page: a ticket's doc can come from work nobody has reviewed.
const SHAPES = 'path, rect, circle, ellipse, line, polyline, polygon, text, image';
const PICTURE = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp);/i;

/** The diagram at its own size, or null when there is nothing in it. */
export function readSvg(text: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement as unknown as SVGSVGElement;
  if (svg.localName !== 'svg') throw new Error('Mermaid did not return a drawing');
  makeSafe(svg);
  if (!svg.querySelector(SHAPES)) return null;
  // Words on a line stand on the page's colour, with no frame of their own.
  for (const frame of Array.from(svg.querySelectorAll('.edgeLabel > rect'))) frame.setAttribute('stroke', 'none');
  const [, , width, height] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/);
  // Mermaid's own size is "as wide as the page, up to its width", which shrinks the text in a narrow pane.
  if (width && height) {
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.style.removeProperty('max-width');
  }
  return svg;
}

function makeSafe(svg: SVGSVGElement): void {
  for (const el of Array.from(svg.querySelectorAll('script, style, foreignObject, iframe'))) el.remove();
  for (const image of Array.from(svg.querySelectorAll('image'))) {
    if (!PICTURE.test(image.getAttribute('href') ?? '')) image.remove();
  }
  for (const link of Array.from(svg.querySelectorAll('a'))) {
    link.closest('[cursor]')?.removeAttribute('cursor');
    // A group, not nothing: the link can carry the place and colour of what is in it.
    const group = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', link.closest('text') ? 'tspan' : 'g');
    for (const { name, value } of Array.from(link.attributes)) if (!/^(?:href|xlink:href|target|rel)$/.test(name)) group.setAttribute(name, value);
    // What no longer opens is not underlined.
    for (const el of [group, ...Array.from(link.querySelectorAll('[text-decoration]'))]) el.removeAttribute('text-decoration');
    group.append(...Array.from(link.childNodes));
    link.replaceWith(group);
  }
  for (const el of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
    for (const { name, value } of Array.from(el.attributes)) {
      const address = /(?:^|:)(?:href|src)$/i.test(name) && !value.startsWith('#') && !PICTURE.test(value);
      const outside = /url\(\s*(?!["']?#)/i.test(value) && !name.startsWith('data-') && !name.startsWith('aria-');
      if (address || outside || /^on/i.test(name)) el.removeAttribute(name);
    }
  }
}
