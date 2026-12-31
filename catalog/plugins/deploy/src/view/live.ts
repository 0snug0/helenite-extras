// Under an app's row: how much of today's limit is used, then the long jobs the app reports.
import { ui } from 'helenite';
import { linesOf } from '../calls';
import type { Online } from '../providers/types';
import type { Screen } from './view';

export function drawLive(body: HTMLElement, s: Screen, o: Online): void {
  const { use, jobs } = linesOf(s.deploys, o, Date.now(), s.compact);
  if (!use && !jobs.length) return;
  const el = body.createDiv({ cls: 'deploy-live' });
  if (use) {
    const line = ui.meter(el, { ...use, title: 'Show all limits' });
    const open = () => s.go({ screen: 'usage', account: o.project });
    line.addClass('deploy-use');
    line.setAttrs({ role: 'button', tabindex: '0' });
    line.dataset.deployFocus = `use:${o.id}`;
    line.addEventListener('click', open);
    line.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      open();
    });
  }
  for (const job of jobs) ui.meter(el, job);
}
