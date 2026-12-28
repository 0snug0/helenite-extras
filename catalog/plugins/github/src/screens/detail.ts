// The item screens: one pull request or one commit. Wide: two columns that scroll on their own.
// Narrow: one column, with Facts and Checks folded into a disclosure above the description.
import { ui } from 'helenite';
import { ago, prTone } from '../context';
import type { CommitDetail, PullDetail } from '../parse';
import type { ScreenEnv } from '../view/types';
import { renderCommitBody, renderPullBody } from './detail-body';

export type Item = { kind: 'pull'; data: PullDetail } | { kind: 'commit'; data: CommitDetail };

export function drawItem(el: HTMLElement, item: Item, env: ScreenEnv): void {
  const wrap = el.createDiv({ cls: 'github-split-wrap' });
  const split = wrap.createDiv({ cls: 'github-split' });
  if (env.compact) {
    // One column: title and meta, Facts and Checks in a closed disclosure, then the content.
    split.addClass('is-compact');
    const main = split.createDiv({ cls: 'github-main' });
    drawHead(main, item);
    const fold = ui.disclosure(main, {
      title: 'Facts and checks',
      open: env.kept.has('facts'),
      onToggle: (open) => {
        fold.setOpen(open);
        if (open) env.kept.set('facts', 1);
        else env.kept.delete('facts');
      },
    });
    fill(fold.body, main.createDiv(), item, env);
    env.scrollArea(main, 'main');
    return;
  }
  const side = split.createDiv({ cls: 'github-side' });
  const main = split.createDiv({ cls: 'github-main' });
  drawHead(main, item);
  fill(side, main, item, env);
  env.scrollArea(side, 'side');
  env.scrollArea(main, 'main');
}

function fill(side: HTMLElement, main: HTMLElement, item: Item, env: ScreenEnv): void {
  if (item.kind === 'pull') renderPullBody(side, main, item.data, env);
  else renderCommitBody(side, main, item.data, env.md);
}

function drawHead(el: HTMLElement, item: Item): void {
  const head = el.createDiv({ cls: 'github-head' });
  if (item.kind === 'pull') {
    const pr = item.data;
    head.createEl('h2', { cls: 'github-title', text: pr.title });
    head.createDiv({ cls: 'github-meta', text: `${pr.author} · updated ${ago(pr.updatedAt)} · ${pr.headRefName} → ${pr.baseRefName}` });
  } else {
    const c = item.data;
    head.createEl('h2', { cls: 'github-title', text: c.subject });
    head.createDiv({ cls: 'github-meta', text: `${c.short} · ${c.author} · ${ago(c.date)}` });
  }
}

export function itemToolbar(item: Item, compact: boolean): { status?: { text: string; tone: ReturnType<typeof prTone> }; title: string } {
  if (item.kind === 'pull') {
    const pr = item.data;
    return { status: { text: pr.isDraft ? 'draft' : pr.state.toLowerCase(), tone: pr.isDraft ? 'default' : prTone(pr.state) }, title: compact ? `#${pr.number}` : `#${pr.number} ${pr.title}` };
  }
  return { title: item.data.short };
}
