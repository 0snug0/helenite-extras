// The text of a message as blocks to draw. Pure. It is not handed to Helenite's note renderer: that runs what a note may
// hold (queries, embeds, images from the web), and an old message must do nothing when it is opened.

export interface Span {
  text: string;
  kind: 'text' | 'strong' | 'code' | 'link';
  href?: string;
}

export interface Block {
  /** `code` keeps its spaces and is never formatted: a code block or a table. */
  kind: 'text' | 'heading' | 'code';
  spans: Span[];
}

const INLINE = /(`+)(?!`)([\s\S]*?[^`])\1(?!`)|\*\*(?=\S)([\s\S]*?\S)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function spans(text: string): Span[] {
  const out: Span[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ kind: 'text', text: text.slice(at, m.index) });
    if (m[1]) out.push({ kind: 'code', text: m[2] });
    else if (m[3]) out.push({ kind: 'strong', text: m[3].replace(/`/g, '') });
    else out.push({ kind: 'link', text: m[4].replace(/`/g, ''), href: m[5] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) });
  return out;
}

/** Paragraphs, headings, code blocks and tables, with bold, code and links in them. The rest stays as it was typed. */
export function blocks(text: string): Block[] {
  const out: Block[] = [];
  let lines: string[] = [];
  let table = false;
  const flush = () => {
    const body = lines.join('\n');
    if (body.trim()) out.push(table ? { kind: 'code', spans: [{ kind: 'text', text: body }] } : { kind: 'text', spans: spans(body) });
    lines = [];
    table = false;
  };
  const all = text.split(/\r?\n/);
  for (let i = 0; i < all.length; i++) {
    const line = all[i];
    const fence = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    const row = /^\s*\|.*\|\s*$/.test(line);
    if (fence) {
      flush();
      const code: string[] = [];
      while (++i < all.length && !all[i].trimStart().startsWith(fence)) code.push(all[i]);
      if (code.length) out.push({ kind: 'code', spans: [{ kind: 'text', text: code.join('\n') }] });
    } else if (heading) {
      flush();
      out.push({ kind: 'heading', spans: spans(heading[1]) });
    } else if (!line.trim()) flush();
    else {
      if (row !== table) flush();
      table = row;
      lines.push(line);
    }
  }
  flush();
  return out;
}
