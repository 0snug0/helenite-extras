// The lines at the top of a base: what is not drawn, and what to do when the rows cannot be reached.
import { ui, type ButtonOptions } from 'helenite';
import type { Trouble } from '../store/cloudflare';
import type { NoToken } from '../online';

/** What Cloudflare keeps for nothing in one database, and where the line starts to say so. */
export const FREE_BYTES = 500_000_000;
const NEAR = 0.8;

export interface Acts {
  retry(): void;
  connect(): void;
  pluginSettings(): void;
  startAgain(): void;
}

const clock = (ms: number, day = false) => new Date(ms).toLocaleString(undefined, { ...(day ? { month: 'short', day: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' });

/** When Cloudflare counts from zero again: midnight UTC, in this computer's time. */
export function resetTime(now = Date.now()): string {
  const d = new Date(now);
  const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return `${new Date(at).getDate() === d.getDate() ? '' : 'tomorrow '}at ${clock(at)}`;
}

export function keptLine(at: number | null): string {
  if (!at) return '';
  const today = new Date(at).toDateString() === new Date().toDateString();
  return ` These are the rows as of ${clock(at, !today)}, to read only.`;
}

export function troubleLine(kind: Trouble, message: string, keptAt: number | null, acts: Acts): { text: string; action?: ButtonOptions } {
  const kept = keptLine(keptAt);
  const again: ButtonOptions = { text: 'Try again', onClick: acts.retry };
  switch (kind) {
    case 'offline': return { text: `Cloudflare could not be reached. Check your connection.${kept}`, action: again };
    case 'token': return { text: `Cloudflare refused the token. It may be deleted, out of date or without the D1 permission.${kept}`, action: { text: 'Change the token', onClick: acts.connect } };
    case 'daily': return { text: `Today’s free use of Cloudflare D1 is used up. It starts again ${resetTime()}. Nothing is charged.${kept}`, action: again };
    case 'full': return { text: `Your Cloudflare database is full, so nothing more can be added. Delete rows you do not need, or a base with its rows. Nothing is charged.${kept}`, action: again };
    case 'gone': return { text: 'The rows of this base are no longer online: its table was deleted in Cloudflare.', action: { text: 'Start again, empty', onClick: acts.startAgain } };
    default: return { text: `Cloudflare could not give the rows: ${message}${kept}`, action: again };
  }
}

export function noTokenLine(why: NoToken, acts: Acts): { text: string; action: ButtonOptions } {
  if (why === 'off') return { text: 'An online base needs the Bases plugin on for all projects, so your Cloudflare token can be used.', action: { text: 'Open plugin settings', onClick: acts.pluginSettings } };
  if (why === 'other-account') return { text: 'The rows of this base are in another Cloudflare account. Add a token for that one to see them.', action: { text: 'Add a token', onClick: acts.connect } };
  return { text: 'The rows of this base are in a Cloudflare account. Add a token for it to see them.', action: { text: 'Add a token', onClick: acts.connect } };
}

export function sizeLine(bytes: number): string | null {
  if (bytes < FREE_BYTES * NEAR) return null;
  return `Your Cloudflare database holds ${Math.round(bytes / 1_000_000)} MB of the 500 MB that are free. At 500 MB nothing more can be added; nothing is charged.`;
}

/** `formulas (a, b), the map view "X"` as a sentence. */
export function notDrawnLine(parts: string[]): string {
  const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(parts);
  return `Kept in the file, not shown here: ${list}.`;
}

export function filterLine(unknown: string[]): string {
  return `${unknown.length === 1 ? 'A filter is' : `${unknown.length} filters are`} not read, so there may be more rows here than you asked for: ${unknown.join(' · ')}`;
}

export function line(parent: HTMLElement, tone: 'info' | 'warning' | 'error', text: string, action?: ButtonOptions): void {
  ui.callout(parent, { tone: tone as never, text, ...(action ? { action } : {}) });
}
