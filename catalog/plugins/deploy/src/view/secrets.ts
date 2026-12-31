// The secrets of an app with its own Worker: which are set, and changing one. No value is ever shown.
import { Setting } from 'obsidian';
import { ui } from 'helenite';
import type { Online } from '../providers/types';
import type { Screen } from './view';

const NAMING = `"cloudflare": {
  "bindings": {
    "API_KEY": { "description": "What it is for" }
  }
}`;

export function drawSecrets(body: HTMLElement, s: Screen, o: Online | undefined): void {
  if (!o || o.at === undefined) return void ui.errorState(body, 'This app is not online any more.');
  const again = () => (s.forget(), s.redraw());
  const got = s.load('secrets', () => s.deploys.secrets(o));
  if (got.state === 'loading') return void ui.loadingState(body, 'Reading the secrets…');
  if (got.state === 'failed') return void ui.errorState(body, got.error, again);
  const elsewhere = s.deploys.signIn.takesPart(o) ? 'The people and the Google client are set in Sign-in, not here.' : '';
  if (!got.value.length) {
    ui.emptyState(body, 'This app names no secrets.');
    const how = body.createDiv({ cls: 'deploy-form' });
    if (elsewhere) how.createDiv({ cls: 'deploy-fact', text: elsewhere });
    ui.codeBlock(how, NAMING, { title: 'Name them in its package.json', onCopy: (code) => s.host.copy(code) });
    return;
  }
  const box = body.createDiv({ cls: 'deploy-form' });
  const rows = box.createDiv();
  for (const x of got.value) {
    const row = new Setting(rows).setName(x.name).setDesc(x.description);
    row.controlEl.createSpan({ cls: 'deploy-fact', text: x.set ? 'Set' : 'Not set' });
    const act = (icon: string, label: string, run: () => Promise<boolean>) => {
      const b = ui.button(row.controlEl, { variant: 'icon', icon, label, onClick: () => void run().then((done) => {
        if (!done) return;
        // Said here and not asked again, so the list keeps its place. One nothing names is gone once it is cleared.
        x.set = icon === 'pencil';
        if (!x.set && !x.named) got.value.splice(got.value.indexOf(x), 1);
        s.redraw();
      }) });
      b.el.dataset.deployFocus = `${icon}:${x.name}`;
    };
    act('pencil', x.set ? 'Change' : 'Set', () => s.host.changeSecret(o, x));
    if (x.set) act('x', 'Clear', () => s.host.clearSecret(o, x));
  }
  box.createDiv({ cls: 'deploy-fact', text: 'Kept by Cloudflare, not in this project. A saved value cannot be shown again. A change is live at once.' });
  if (elsewhere) box.createDiv({ cls: 'deploy-fact', text: elsewhere });
}
