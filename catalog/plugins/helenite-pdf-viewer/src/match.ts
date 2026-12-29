// Finding words in the text of a page. Plain functions.

export interface Match {
  from: number;
  to: number;
}

/** A page's text made easy to compare: small letters, no accents, one space for any gap. `at` leads back to the original. */
export interface Folded {
  raw: string;
  text: string;
  at: Uint32Array;
}

const MARKS = /\p{M}/gu;

export function fold(text: string): Folded {
  let out = '';
  const at: number[] = [];
  let i = 0;
  let joined = false;
  for (const char of text) {
    const next = text.charAt(i + char.length);
    if (joined) joined = false;
    else if (/\s/.test(char)) {
      if (out && !out.endsWith(' ')) {
        out += ' ';
        at.push(i);
      }
    } else if ((char === '-' || char === '\u00ad') && next === '\n' && /\p{L}$/u.test(out)) {
      // A word broken at the end of a line is one word: skip the hyphen and the break.
      joined = true;
    } else {
      const plain = char.normalize('NFKD').replace(MARKS, '').toLowerCase();
      for (let k = 0; k < plain.length; k++) at.push(i);
      out += plain;
    }
    i += char.length;
  }
  return { raw: text, text: out, at: Uint32Array.from(at) };
}

/** Every match, in order, as places in the original text. `query` is folded the same way. */
export function findAll(page: Folded, query: string): Match[] {
  const words = fold(query).text;
  if (!words.trim()) return [];
  const out: Match[] = [];
  for (let i = page.text.indexOf(words); i >= 0; i = page.text.indexOf(words, i + words.length)) {
    const last = page.at[i + words.length - 1]!;
    out.push({ from: page.at[i]!, to: last + (page.raw.codePointAt(last)! > 0xffff ? 2 : 1) });
  }
  return out;
}

/** What the bar says. `busy` while pages are still being read. */
export function countText(o: { query: string; total: number; at: number; busy: boolean; noText: boolean }): string {
  if (!o.query.trim()) return '';
  if (o.total) return `${o.at + 1} of ${o.total}${o.busy ? '+' : ''}`;
  if (o.busy) return 'Searching';
  return o.noText ? 'No text in this PDF' : 'No matches';
}
