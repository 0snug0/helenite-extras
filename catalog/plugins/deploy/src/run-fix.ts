// What Helenite's work queue offers when a command the user ran on a ticket failed and its output says to use Deploy.
// The output can hold passwords: it is only looked through here, never kept, logged or sent.
import { ago } from './ago';
import type { Deploys, Status } from './deploys';
import type { DeployState } from './nav';
import { waitsForTakeOver } from './providers/cloudflare-made';
import type { Online } from './providers/types';

/** The contract, in docs/dev/plugins.md. */
export interface RunFix {
  id: string;
  text: string;
  action?: { label: string; leaves?: boolean; run(step: (text: string) => void): Promise<void> };
  done?: string;
  failed?: { label: string; run(): Promise<void> };
}

export interface FixHost {
  deploys: Pick<Deploys, 'sources' | 'state' | 'status' | 'busy'>;
  /** Updates it as its row in the list does. Rejects with why. */
  update(o: Online, heard: (text: string) => void): Promise<void>;
  open(state: DeployState): Promise<void>;
}

/** Updating the plugin itself is not Update in Deploy. */
const THE_PLUGIN = /\bupdate (the )?Deploy\b/gi;

/** `media` is not in `multimedia` or `media-server`. */
function names(text: string, name: string): boolean {
  const exact = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !!name.trim() && new RegExp(`(?<![\\p{L}\\p{N}_-])${exact}(?![\\p{L}\\p{N}_-])`, 'u').test(text);
}

/** One app can be online in more places. What can be done now goes first. */
const ORDER: Status[] = ['failed', 'changed', 'never', 'removing', 'online'];

export function runFix(output: string, host: FixHost): RunFix | null {
  const { deploys } = host;
  const text = output.replace(THE_PLUGIN, '');
  if (!/\bDeploy\b/.test(output) || !/\bupdate\b|\bput online\b/i.test(text)) return null;
  const sources = deploys.sources();
  const all = deploys.state.all();
  const name = [...sources.map((s) => s.name), ...all.map((o) => o.source.name)].sort((a, b) => b.length - a.length).find((n) => names(text, n));
  if (name === undefined) return null;

  const source = sources.find((s) => s.name === name);
  const open = (state: DeployState) => ({ label: 'Open Deploy', leaves: true, run: () => host.open(state) });
  const list = open({ screen: 'online' });
  const here = all.filter((o) => o.source.name === name || o.source.folder === source?.folder);
  if (!here.length) return { id: `put:${source!.folder}`, text: `${name} is not in Deploy yet. Put it online there first.`, action: open({ screen: 'new', folder: source!.folder }) };

  const working = here.find((o) => deploys.busy.has(o.id));
  if (working) return { id: `busy:${working.id}`, text: `Deploy is ${working.made.removing ? 'removing' : 'working on'} ${name} now. Wait until that is done.`, action: list };

  const { o, status } = here.map((o) => ({ o, status: deploys.status(o) })).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))[0]!;
  if (status === 'removing') return { id: `removing:${o.id}`, text: `${name} is not fully removed from Deploy. Finish that there first.`, action: list };
  // It is in the list already, so the form refuses it: its row takes it over.
  if (waitsForTakeOver(o)) return { id: `take-over:${o.id}`, text: `${name} is not taken over in Deploy yet. Finish that there first.`, action: list };
  // The same id as the update: when that was just done and the command fails again, the queue says so.
  const id = `update:${o.id}`;
  if (status === 'online') return { id, text: `${name} is up to date in Deploy, last updated ${ago(o.at!)}.` };
  return {
    id,
    text: `This command needs ${name} updated in Deploy first.`,
    action: {
      label: `Update ${name}`,
      run: async (step) => {
        try {
          // The button can be pressed long after it was drawn.
          const now = deploys.state.get(o.id);
          if (!now) throw new Error('It is not in Deploy any more.');
          await host.update(now, (t) => step(`Updating ${name}: ${t.charAt(0).toLowerCase()}${t.slice(1)}`));
        } catch (e) {
          throw new Error(`Could not update ${name}: ${(e as Error).message}`);
        }
      },
    },
    done: `${name} is updated.`,
    failed: { label: 'Open Deploy', run: () => host.open({ screen: 'online' }) },
  };
}
