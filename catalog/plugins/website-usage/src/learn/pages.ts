// The learning screens: progress while samples are collected, and the profile review. Plain data in, ui parts out.
import { ui } from 'helenite';
import { LEARN, type Profile, type ProfileField } from '@helenite/usage-schema';
import type { LearnInfo } from './info';
import { percent } from './info';

export interface LearnHost {
  /** Draws a title row with icon buttons at the right. */
  header(el: HTMLElement, title: string, buttons: { icon: string; label: string; onClick: () => void }[], badge?: string): void;
  stopLearning(domain: string): void;
  discardLearning(domain: string): void;
  toggleField(domain: string, key: string, enabled: boolean): void;
  startRecording(domain: string): void;
  relearn(domain: string): void;
}

export function drawLearning(el: HTMLElement, h: LearnHost, domain: string, info: LearnInfo): void {
  h.header(el, domain, [
    { icon: 'pause', label: 'Stop learning and review', onClick: () => h.stopLearning(domain) },
    { icon: 'trash', label: 'Discard samples', onClick: () => h.discardLearning(domain) },
  ], 'Learning');
  const n = info.progress?.count ?? 0;
  const box = el.createDiv({ cls: 'website-usage-card' });
  box.createDiv({ text: `Collecting samples. At ${LEARN.samples} the plugin works out what is useful and asks you to review it.` });
  ui.meter(box, { layout: 'stacked', label: 'Samples', value: percent(n), text: `${n} of ${LEARN.samples}`, tone: 'accent' });
  box.createDiv({ cls: 'website-usage-sub', text: 'Samples stay in the extension until learning ends.' });
  const seen = info.progress ? `Seen so far: ${info.progress.pageTypes} page types, ${info.progress.clickTargets} click targets. ` : '';
  el.createDiv({ cls: 'website-usage-sub', text: `${seen}Never sampled: field values, passwords, cookies, text you type.` });
}

function fieldRow(parent: HTMLElement, h: LearnHost, domain: string, f: ProfileField, locked: boolean): void {
  const detail = f.kind === 'click' ? `${f.source} · ${f.times ?? 0} times` : `${f.source} · ${Math.round(f.coverage * 100)}%`;
  new ui.settings.row(parent).setName(f.name).setDesc(detail).addToggle((t) => t.setValue(f.enabled).setDisabled(locked).onChange((v) => h.toggleField(domain, f.key, v)));
}

export function drawReview(el: HTMLElement, h: LearnHost, domain: string, p: Profile): void {
  const active = p.status === 'active';
  h.header(el, domain, [{ icon: 'trash', label: 'Discard profile', onClick: () => h.discardLearning(domain) }], 'Review');
  if (!p.fields.length) {
    const empty = el.createDiv({ cls: 'website-usage-empty' });
    ui.emptyState(empty, 'Nothing useful found.');
    empty.createDiv({ cls: 'website-usage-steps', text: 'Every field was constant, noisy or looked like a secret. Nothing was recorded for this site.' });
    ui.button(empty, { text: 'Learn again', variant: 'primary', onClick: () => h.relearn(domain) });
    return;
  }
  el.createDiv({ cls: 'website-usage-sub', text: `From ${p.samples} samples the plugin kept ${p.fields.length} of ${p.fields.length + p.dropped.length} things. Switch off anything you do not want recorded.` });
  const kept = ui.listGroup(el, { title: 'Kept', count: p.fields.length });
  for (const f of p.fields) fieldRow(kept.body, h, domain, f, false);
  if (p.dropped.length) {
    const d = ui.disclosure(el, { title: 'Dropped', summary: String(p.dropped.length) });
    for (const f of p.dropped) ui.listRow(d.body, { title: f.name, meta: f.reason });
  }
  if (!active) {
    const foot = el.createDiv({ cls: 'website-usage-foot' });
    ui.button(foot, { text: 'Start recording', variant: 'primary', onClick: () => h.startRecording(domain) });
  }
}
