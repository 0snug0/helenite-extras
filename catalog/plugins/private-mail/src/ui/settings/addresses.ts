// The Addresses card, and what is wrong with the whole account above the cards.
import { ui } from 'helenite';
import type { Home } from '../../store/home';
import { openSettings, PUBLISHING } from '../open-settings';
import type { Problem } from './model';
import { addField, iconButton, item, region, undo, type CardContext, type Refresh } from './parts';

export interface State {
  tone: 'info' | 'warning' | 'danger';
  text: string;
  fix?: 'sign-in' | 'again' | 'keep';
}

/** What to say above the cards. Pure. `addressesOn`: null while it is not known. */
export function settingsStates(f: { problem: Problem | null; blocked: boolean; home: Home; addressesOn: number | null }): State[] {
  const states: State[] = [];
  const { problem, home } = f;
  if (f.blocked || problem?.code === 'blocked') states.push({ tone: 'danger', text: 'helenite.app has stopped the mail of this account. Nothing arrives, and the addresses cannot be changed.' });
  else if (problem?.code === 'signed-out') states.push({ tone: 'warning', text: 'You are not signed in to Helenite. Sign in under Settings → Publishing to see your addresses and filters.', fix: 'sign-in' });
  else if (problem?.code === 'offline') states.push({ tone: 'warning', text: 'helenite.app cannot be reached, so addresses and filters cannot be changed now.', fix: 'again' });
  else if (problem) states.push({ tone: 'danger', text: problem.message, fix: 'again' });
  if (home.state === 'other') states.push({ tone: 'info', text: `Mail is kept in ${home.name}. Turning on an address here moves it to this project.`, fix: 'keep' });
  else if (home.state === 'none' && f.addressesOn) states.push({ tone: 'info', text: 'No project keeps your mail yet.', fix: 'keep' });
  return states;
}

export function drawStates(parent: HTMLElement, { plugin, model }: CardContext): Refresh {
  const draw = region(parent);
  const FIX = {
    'sign-in': { text: 'Open Settings', onClick: () => openSettings(plugin, PUBLISHING) },
    again: { text: 'Check again', onClick: () => model.load() },
    keep: { text: 'Keep mail here', onClick: () => plugin.keepMailHere() },
  };
  return () => {
    const { info, problem } = model;
    const states = settingsStates({ problem, blocked: !!info?.blocked, home: plugin.mailbox.home(), addressesOn: info && info.addresses.filter((a) => a.on).length });
    draw(states, (el) => {
      for (const s of states) ui.callout(el, { tone: s.tone, text: s.text, live: true, action: s.fix && FIX[s.fix] });
    });
  };
}

export function drawAddresses(parent: HTMLElement, { model }: CardContext): Refresh {
  const card = ui.card(parent, { title: 'Addresses' });
  const own = () => model.info?.addresses.find((a) => a.alias === null)?.address ?? '';
  addField(card, {
    label: 'New address', field: 'New address', placeholder: 'shop', suffix: () => `.${own()}`,
    onAdd: async (text) => ((await model.addAlias(text)) ? null : (model.errors['new-address'] ?? 'It could not be added.')),
  });
  const plus = card.head.querySelector<HTMLButtonElement>('.private-mail-add')!;
  const draw = region(card.body);
  return () => {
    const { info, problem, errors } = model;
    const blocked = !!info?.blocked || problem?.code === 'blocked';
    plus.disabled = !info || blocked;
    // The note above the cards says why there is nothing.
    card.el.toggle(!!info || !problem);
    draw([model.version, info?.addresses, blocked, !!problem, errors.addresses], (el) => {
      if (!info) return void ui.loadingState(el, 'Loading…');
      if (!info.addresses.some((a) => a.on)) ui.callout(el, { tone: 'warning', text: 'Every address is off, so no mail arrives. Turn one on to use it.' });
      for (const { alias, address, on } of info.addresses) {
        const end = item(el, { text: address, sub: on ? 'On' : 'Off: gets no mail' });
        if (alias !== null) {
          const remove = iconButton(end, `remove ${alias}`, 'trash-2', `Remove ${address}`, async () => {
            const back = await model.removeAlias(alias);
            if (back) undo(`${address} removed`, back);
          });
          remove.setDisabled(blocked);
        }
        const toggle = ui.toggle(end, { value: on, label: address, hideLabel: true, disabled: blocked, onChange: (v) => void model.setAddress(alias, v) });
        toggle.el.dataset.key = `switch ${alias ?? ''}`;
      }
      if (errors.addresses) ui.callout(el, { tone: 'danger', live: true, text: errors.addresses });
    });
  };
}
