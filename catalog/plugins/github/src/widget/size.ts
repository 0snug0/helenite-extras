// Pure helpers of the widget: which size fits, and what a code block's body asks for. No Obsidian imports (tests run under Node).
import type { PrState } from '../parse';

export type WidgetSize = 'small' | 'medium' | 'large';
export const SIZES: WidgetSize[] = ['small', 'medium', 'large'];

/** Room each size needs, in px of pane height. Small is about 160, medium about 280, large fills the panel. */
export const MEDIUM_MIN = 280;
export const LARGE_MIN = 420;

/** The largest size that fits a pane of this height. An unmeasured pane (0) gets small. */
export function pickSize(height: number): WidgetSize {
  if (height >= LARGE_MIN) return 'large';
  if (height >= MEDIUM_MIN) return 'medium';
  return 'small';
}

export interface BlockOptions {
  size: WidgetSize;
  state: PrState;
  /** One message per bad line; the block shows them in a callout. */
  errors: string[];
}

const STATES: PrState[] = ['open', 'closed', 'merged', 'all'];

/** Reads the lines of a `github-widget` block body: `size: small|medium|large`, `state: open|closed|merged|all`. */
export function parseBlock(source: string, fallbackState: PrState = 'open'): BlockOptions {
  const out: BlockOptions = { size: 'medium', state: fallbackState, errors: [] };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([A-Za-z]+)\s*:\s*(.*)$/.exec(line);
    if (!m) {
      out.errors.push(`Not a "name: value" line: ${line}`);
      continue;
    }
    const key = m[1].toLowerCase();
    const value = m[2].trim().toLowerCase();
    if (key === 'size') {
      if (SIZES.includes(value as WidgetSize)) out.size = value as WidgetSize;
      else out.errors.push(`size must be small, medium or large, not "${m[2].trim()}".`);
    } else if (key === 'state') {
      if (STATES.includes(value as PrState)) out.state = value as PrState;
      else out.errors.push(`state must be open, closed, merged or all, not "${m[2].trim()}".`);
    } else {
      out.errors.push(`Unknown option "${m[1]}". Use size or state.`);
    }
  }
  return out;
}
