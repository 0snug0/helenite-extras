// What a step that asks for a plugin gets: a line under its ticket, an Install button, or a tick.
import type { Data } from './data';
import type { Standing } from './installed';
import { NOT_RELEASED, whichPlugin, type PublishedPlugin } from './match';
import type { Step } from './steps';

export interface Offer {
  /** A second line under the ticket. */
  line?: string;
  /** The plugin its Install button opens. */
  install?: { id: string; name: string };
}

export interface Offers {
  byKey: Record<string, Offer>;
  /** Unticked steps whose plugin is on and was installed after their ticket closed. */
  finished: string[];
}

export function offersFor(steps: readonly Step[], data: Data, plugins: readonly PublishedPlugin[], standing: (id: string) => Standing, canOpen: boolean): Offers {
  const out: Offers = { byKey: {}, finished: [] };
  const done = new Set(data.ticked);
  const held = new Set(data.unticked);
  for (const step of steps) {
    if (done.has(step.key)) continue;
    const id = whichPlugin(step.text, plugins);
    if (!id) continue;
    if (id === NOT_RELEASED) {
      out.byKey[step.key] = { line: 'Not released yet' };
      continue;
    }
    const s = standing(id);
    if (s.on && (s.installedAt ?? 0) > step.closedAt && !held.has(step.key)) out.finished.push(step.key);
    else if (s.installed && !s.on) out.byKey[step.key] = { line: 'Installed, but off: turn it on in Settings' };
    else if (!s.installed && canOpen) out.byKey[step.key] = { install: { id, name: plugins.find((p) => p.id === id)!.name } };
  }
  return out;
}
