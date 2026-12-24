// What of an embedded note is shown. Plain functions: the app's `resolveSubpath` is asked by the caller.

/** The parts of `resolveSubpath`'s answer that are read. */
export interface Found {
  type: string;
  start: { offset: number; col: number };
  end: { offset: number } | null;
  list?: unknown;
}
export interface Meta {
  frontmatterPosition?: { end: { offset: number } };
}

/** How many notes may be inside one another before the next is only a link. */
export const DEPTH = 3;

/** Whether `path` is drawn inside `chain` (the page first, then each note around this place) or left as a link. */
export const draws = (chain: string[], path: string): boolean => chain.length <= DEPTH && !chain.includes(path);

/** `![[Note#Part|shown]]` as the note's path and its `#` part. */
export function parts(src: string): { path: string; subpath: string } {
  const link = src.split('|')[0]!.trim();
  const hash = link.indexOf('#');
  return hash < 0 ? { path: link, subpath: '' } : { path: link.slice(0, hash).trim(), subpath: link.slice(hash) };
}

/** Block ids are addresses, not words. Fenced code keeps what it says. */
function withoutIds(text: string): string {
  let fence = '';
  return text
    .split('\n')
    .flatMap((line) => {
      const mark = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(line)?.[1] ?? '';
      if (fence) {
        if (mark.startsWith(fence)) fence = '';
        return [line];
      }
      if (mark) fence = mark;
      if (/^\s*\^[\w-]+\s*$/.test(line)) return [];
      return [line.replace(/\s+\^[\w-]+[ \t\r]*$/, '')];
    })
    .join('\n');
}

/** A list item cut out of a deeper list would read as code: take its indent off every line. */
function dedent(text: string): string {
  const indent = /^[ \t]*/.exec(text)![0];
  return indent ? text.split('\n').map((l) => (l.startsWith(indent) ? l.slice(indent.length) : l)).join('\n') : text;
}

/** The text to draw: the note without its properties, or the found heading with what is under it, or the found block. */
export function cut(data: string, meta: Meta | null, found: Found | null): string {
  let text: string;
  if (found) {
    const from = found.start.offset - (found.type === 'block' ? found.start.col : 0);
    text = data.slice(from, found.end?.offset ?? data.length);
    if (found.type === 'block') text = dedent(text);
  } else {
    text = data.slice(meta?.frontmatterPosition?.end.offset ?? 0);
  }
  text = withoutIds(text).replace(/^(?:[ \t\r]*\n)+/, '').trimEnd();
  // A leading rule would be read as the start of properties.
  return text.startsWith('---') ? `\n${text}` : text;
}
