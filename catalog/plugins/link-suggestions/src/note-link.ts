// The link to a note written at a place in a line. Pure: it reads text, not the editor, which keeps fenced code out
// itself (nothing in a code block is drawn as a link).

export interface NoteLink {
  /** What `openLinkText` takes: `Note`, `Note#Heading` or `#Heading`. */
  link: string;
  /** Columns of the whole link: `from` is its first character, `to` is just past its last. */
  from: number;
  to: number;
}

const WIKI = /\[\[([^[\]]+)\]\]/g;
// `[text](address "title")`: the address may be in angle brackets, or hold one level of parentheses.
const MARKDOWN = /\[(?:[^[\]]|\[[^\]]*\])*\]\(\s*(<[^<>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
const SCHEME = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

/** The line with the inside of its code spans blanked, so brackets in code are not read as links. */
function withoutCode(line: string): string {
  return line.replace(/(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (span) => '\u0001'.repeat(span.length));
}

/** Not an embed, and not escaped. */
function isLink(text: string, at: number): boolean {
  return text[at - 1] !== '!' && text[at - 1] !== '\\';
}

function decoded(address: string): string {
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}

export function noteLinkAt(line: string, ch: number): NoteLink | null {
  const text = withoutCode(line);
  for (const pattern of [WIKI, MARKDOWN]) {
    for (const match of text.matchAll(pattern)) {
      const from = match.index;
      const to = from + match[0].length;
      if (ch < from || ch >= to || !isLink(text, from)) continue;
      // Read from the line itself: a heading's name may hold code.
      const written = line.slice(from, to);
      let link: string;
      if (pattern === WIKI) {
        // In a table the pipe is written `\|`.
        link = written.slice(2, -2).split('|')[0]!.replace(/\\$/, '').trim();
      } else {
        const address = written.match(new RegExp(`^${MARKDOWN.source}$`))?.[1]?.replace(/^<|>$/g, '') ?? '';
        if (SCHEME.test(address)) continue;
        link = decoded(address).trim();
      }
      if (link) return { link, from, to };
    }
  }
  return null;
}
