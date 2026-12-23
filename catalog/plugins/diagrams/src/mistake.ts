/** Why a block has no diagram. `code` is Mermaid's own, `line` counts from 1 in the block's source. */
export interface Mistake {
  code?: string;
  line?: number;
}

export function mistakeText({ code, line }: Mistake): string {
  if (code === 'LIMIT') return 'This diagram is too big to draw.';
  if (code === 'INTERNAL') return 'This diagram could not be drawn.';
  return line ? `This diagram has a mistake on line ${line}.` : 'This diagram has a mistake.';
}
