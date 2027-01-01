// The Filters card: the rules that apply, the agent that proposes more, and what it proposed. And the Gmail forwarding card.
import { ui } from 'helenite';
import { mailboxOf } from '../words';
import { hint, iconButton, item, region, undo, type CardContext, type Refresh } from './parts';
import { readsAs, type AnyRule } from './rules';

export function drawFilters(parent: HTMLElement, { plugin, model }: CardContext): Refresh {
  const card = ui.card(parent, { title: 'Filters' });
  const own = () => mailboxOf(model.info?.addresses.find((a) => a.alias === null)?.address ?? 'you');
  const saved = region(card.body);
  const composer = ui.composer(card.body, {
    layout: 'card',
    placeholder: 'Tell the agent: send receipts to my Gmail, drop newsletters',
    submitIcon: 'arrow-up',
    submitLabel: 'Propose filters',
    onSubmit: (text) => model.ask(text),
  });
  const proposed = region(card.body);

  /** Forwarding that is off, or not confirmed, would have the rule refused. */
  const needs = ({ at, rule }: AnyRule): string | undefined => {
    if (at !== 'relay') return undefined;
    if (rule.then === 'drop') return 'Cannot be undone';
    return rule.then === 'forward' && !model.info?.forward?.verified ? 'Needs Gmail forwarding, below' : undefined;
  };

  return () => {
    const { info, errors } = model;
    const rules = model.rules();
    saved([model.version, rules, !!info, errors.filters, !!model.proposals.length], (el) => {
      if (!rules.length && info) hint(el, 'No filters yet.');
      if (!rules.length && !info) hint(el, 'Your filters show here once helenite.app answers.');
      for (const rule of rules) {
        const { text, icon } = readsAs(rule, own());
        iconButton(item(el, { text, icon }), `remove ${text}`, 'trash-2', 'Remove this filter', async () => {
          const back = await model.removeRule(rule);
          if (back) undo('Filter removed', back);
        });
      }
      if (errors.filters && !model.proposals.length) ui.callout(el, { tone: 'danger', live: true, text: errors.filters });
    });
    composer.el.toggle(!!info && plugin.mailSettings.aiOn);
    composer.setBusy(model.asking);
    proposed([model.version, model.proposals, errors.ask, errors.filters, plugin.mailSettings.aiOn, !!info?.forward?.verified], (el) => {
      if (!plugin.mailSettings.aiOn) hint(el, 'The agent proposes filters while AI is on, below.');
      if (errors.ask) ui.callout(el, { tone: 'warning', live: true, text: errors.ask });
      if (!model.proposals.length) return;
      hint(el, model.proposals.length === 1 ? 'Proposed. It applies once you approve it.' : 'Proposed. Each applies once you approve it.').setAttribute('role', 'status');
      for (const p of model.proposals) {
        const { text, icon } = readsAs(p.rule, own());
        const end = item(el, { text, icon, sub: needs(p.rule) });
        iconButton(end, `discard ${p.id}`, 'x', 'Discard', () => model.discard(p.id)).setDisabled(p.busy);
        iconButton(end, `approve ${p.id}`, 'check', 'Approve', () => model.approve(p.id)).setBusy(p.busy);
      }
      if (errors.filters) ui.callout(el, { tone: 'danger', live: true, text: errors.filters });
    });
  };
}

export function drawForward(parent: HTMLElement, { model }: CardContext): Refresh {
  const card = ui.card(parent, { title: 'Gmail forwarding' });
  const draw = region(card.body);
  return () => {
    const { info, errors } = model;
    draw([model.version, info?.forward, info?.send?.to, !!info, errors.forward], (el) => {
      if (!info) return void hint(el, 'Shows here once helenite.app answers.');
      const { forward, send } = info;
      const to = forward?.address ?? send?.to;
      if (!to) return void hint(el, 'Mail can be forwarded only to the Google address you sign in to Helenite with, and there is none now.');
      const toggle = ui.toggle(el, { value: !!forward, label: `Forward to ${to}`, hint: 'Only the mail that a filter says to forward', onChange: (on) => void model.forward(on) });
      toggle.el.dataset.key = 'forward';
      if (forward && !forward.verified) {
        ui.callout(el, { tone: 'warning', live: true, text: `Open the link Cloudflare sent you at ${forward.address}. Nothing is forwarded before that.`, action: { text: 'Check again', onClick: () => model.forward(true) } })
          .el.dataset.key = 'check';
      }
      if (errors.forward) ui.callout(el, { tone: 'danger', live: true, text: errors.forward });
    });
  };
}
