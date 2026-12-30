// The providers and whether each can be used on this computer.
import { ui } from 'helenite';
import type { Kind } from '../pack';
import type { Provider, ProviderAction, ToolState } from '../providers/types';
import type { Screen } from './view';

/** With a kind: whether it can be used for things of that kind. */
export const providerState = (s: Screen, id: string, kind?: Kind) => {
  const p = s.deploys.provider(id, kind);
  return s.load<ToolState>(p === s.deploys.provider(id) ? `state:${id}` : `state:${id}:${kind}`, () => p.state());
};

const LOOK = {
  ready: { tone: 'success', label: 'Ready' },
  needs: { tone: 'warning', label: 'Needs something else' },
  'signed-out': { tone: 'warning', label: 'Signed out' },
  missing: { tone: 'default', label: 'Not installed' },
  failed: { tone: 'danger', label: 'Failed' },
  refused: { tone: 'danger', label: 'Limited account' },
} as const;

function act(s: Screen, p: Provider, a: ProviderAction): void {
  if ('screen' in a) s.go({ screen: a.screen, provider: p.id });
  else void s.host.connect(a.connect, p.name).then((saved) => saved && (s.forget(), s.redraw()));
}

/** What to do when a provider cannot be used yet: the command to run in a terminal, or what else it needs. */
export function drawFix(parent: HTMLElement, s: Screen, id: string, state: ToolState): void {
  if (state.state === 'ready') return;
  const p = s.deploys.provider(id);
  if (state.state === 'failed' || state.state === 'refused') return void ui.callout(parent, { tone: 'danger', text: state.message });
  if (state.state === 'needs') {
    if (state.message) ui.callout(parent, { tone: 'warning', text: state.message, ...(state.settings ? { action: { text: 'Open Settings', onClick: () => s.host.openSettings() } } : {}) });
    return;
  }
  const missing = state.state === 'missing';
  ui.codeBlock(parent, state.command ?? (missing ? p.install : p.signIn), { title: state.title ?? (missing ? 'Install it from a terminal' : 'Sign in from a terminal'), onCopy: (code) => s.host.copy(code) });
}

/** The same in the form, where the row's buttons are not at hand. */
export function drawFixHere(parent: HTMLElement, s: Screen, id: string, state: ToolState): void {
  const p = s.deploys.provider(id);
  const connect = state.state === 'needs' && !state.settings ? p.actions?.(state).find((a) => 'connect' in a) : undefined;
  if (state.state !== 'needs' || !connect) return drawFix(parent, s, id, state);
  ui.callout(parent, { tone: 'warning', text: state.message || `${p.name} ${state.what}.`, action: { text: connect.label, onClick: () => act(s, p, connect) } });
}

function subText(s: Screen, state: ToolState | null): string {
  if (state?.state === 'ready' && state.says) return `Ready · ${state.says}`;
  if (state?.state === 'ready') return s.compact ? 'Ready' : `Ready · signed in as ${state.account}`;
  if (state?.state === 'needs') return s.compact ? state.short : `Signed in · ${state.what}`;
  if (state && 'what' in state && state.what) return state.what;
  return state ? LOOK[state.state].label : 'Checking…';
}

export function drawProviders(body: HTMLElement, s: Screen): void {
  for (const p of s.deploys.providers) {
    const l = providerState(s, p.id);
    const state: ToolState | null = l.state === 'ready' ? l.value : l.state === 'failed' ? { state: 'failed', message: l.error } : null;
    const look = state ? LOOK[state.state] : { tone: 'default' as const, label: 'Checking…' };
    const dot = state?.state === 'needs' ? { tone: look.tone, label: state.short } : look;
    const all = (state && p.actions?.(state)) || [];
    const menu = () => all.map((a) => ({ title: a.label, icon: a.icon, onClick: () => act(s, p, a) }));
    const actions = s.compact && all.length
      ? [{ id: 'more', icon: 'ellipsis', label: 'More', onClick: () => {
          const at = row.querySelector('[data-action="more"]')!.getBoundingClientRect();
          ui.menu(menu(), { x: at.left, y: at.bottom });
        } }]
      : all.map((a) => ({ id: a.id, icon: a.icon, label: a.label, onClick: () => act(s, p, a) }));
    const sub = subText(s, state);
    const row = ui.listRow(body, { title: p.name, dot, sub, tooltip: `${p.name}\n${sub}`, actions, ...(all.length ? { menu } : {}) });
    row.addClass('deploy-provider');
    for (const b of Array.from(row.querySelectorAll<HTMLElement>('[data-action]'))) b.dataset.deployFocus = `${b.dataset.action}:${p.id}`;
    if (state) drawFix(body.createDiv({ cls: 'deploy-fix' }), s, p.id, state);
  }
}
