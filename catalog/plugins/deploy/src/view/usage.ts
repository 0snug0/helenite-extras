// All limits of one provider account today, and what used them.
import { ui } from 'helenite';
import { ago } from '../ago';
import { clock, num, share, toneOf } from '../lines';
import type { LimitUse } from '../usage';
import type { Screen } from './view';

/** Named under a bar. The rest is one number. */
const MOST = 8;

function byText(l: LimitUse): string {
  const shown = l.by.slice(0, l.by.length > MOST + 1 ? MOST : undefined);
  const rest = l.by.slice(shown.length);
  return [...shown.map((u) => `${u.name} ${num(u.used)}`), ...(rest.length ? [`${rest.length} more ${num(rest.reduce((n, u) => n + u.used, 0))}`] : [])].join(' · ');
}

export function drawUsage(body: HTMLElement, s: Screen, account: string): void {
  const { usage } = s.deploys;
  const use = usage.account(account);
  if (!use) return void ui.errorState(body, 'Nothing is online in this account any more.');
  if (use.error) ui.callout(body, { tone: 'warning', text: use.error, action: { text: 'Try again', onClick: () => void usage.refresh({ force: true, account }) } });
  if (use.at === undefined) {
    if (use.reading || !use.error) ui.loadingState(body, `Asking ${use.provider}…`);
    return;
  }
  const form = body.createDiv({ cls: 'deploy-form' });
  const plan = form.createDiv({ cls: 'deploy-plan' });
  const label = `${use.planName} of this account`;
  plan.createSpan({ text: label });
  const pick = ui.segmented(plan, { ariaLabel: label, options: [{ value: 'free', text: 'Free' }, { value: 'paid', text: 'Paid' }], value: use.plan, onChange: (v) => void usage.setPlan(account, v === 'paid' ? 'paid' : 'free') });
  pick.el.querySelectorAll('button').forEach((b, i) => (b.dataset.deployFocus = `plan:${i}`));
  const paid = use.plan === 'paid';
  for (const l of use.limits) {
    const sub = byText(l);
    ui.meter(form, { layout: 'stacked', label: l.title, text: paid ? num(l.used) : `${num(l.used)} of ${num(l.free)}`, ...(paid ? {} : { value: share(l), tone: toneOf(l) }), ...(sub ? { sub } : {}) });
  }
  const now = Date.now();
  const limits = paid ? 'The paid plan has no limit for a day.' : `All apps in this ${use.provider} account share these limits. They reset at ${clock(use.resets, now)} (midnight UTC).`;
  form.createDiv({ cls: 'deploy-fact', text: `${limits} Read ${ago(use.at, now)}; ${use.provider} can be some minutes behind.` });
}
