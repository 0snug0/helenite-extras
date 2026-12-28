// The providers and whether each can be used on this computer.
import { ui } from 'helenite';
import type { ToolState } from '../providers/types';
import { PROVIDERS } from '../providers';
import type { Screen } from './view';

export const providerState = (s: Screen, id: string) => s.load<ToolState>(`state:${id}`, () => s.deploys.provider(id).state());

const LOOK = {
  ready: { tone: 'success', label: 'Ready' },
  'signed-out': { tone: 'warning', label: 'Signed out' },
  missing: { tone: 'default', label: 'Not installed' },
  failed: { tone: 'danger', label: 'Failed' },
} as const;

/** What to do when a provider cannot be used yet: the command to run in a terminal. */
export function drawFix(parent: HTMLElement, s: Screen, id: string, state: ToolState): void {
  if (state.state === 'ready') return;
  const p = s.deploys.provider(id);
  if (state.state === 'failed') return void ui.callout(parent, { tone: 'danger', text: state.message });
  const missing = state.state === 'missing';
  ui.codeBlock(parent, missing ? p.install : p.signIn, { title: missing ? 'Install it from a terminal' : 'Sign in from a terminal', onCopy: (code) => s.host.copy(code) });
}

export function drawProviders(body: HTMLElement, s: Screen): void {
  for (const p of PROVIDERS) {
    const l = providerState(s, p.id);
    const state: ToolState | null = l.state === 'ready' ? l.value : l.state === 'failed' ? { state: 'failed', message: l.error } : null;
    const look = state ? LOOK[state.state] : { tone: 'default' as const, label: 'Checking…' };
    ui.listRow(body, { title: p.name, dot: look, sub: state?.state === 'ready' ? `Ready · signed in as ${state.account}` : look.label });
    if (state) drawFix(body.createDiv({ cls: 'deploy-fix' }), s, p.id, state);
  }
}
