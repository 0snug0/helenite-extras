/** A note's YAML properties, as text, and its body. */
export function splitFrontmatter(text: string): { yaml: string | null; body: string } {
  const m = /^---\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(text);
  return m ? { yaml: m[1] ?? '', body: text.slice(m[0].length) } : { yaml: null, body: text };
}
