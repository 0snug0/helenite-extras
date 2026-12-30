// How far a move is, and what to do when it stopped.
import { ui } from 'helenite';
import type { StepState } from '../db/move';
import type { Screen } from './view';

const LOOK: Record<StepState['state'], { icon: string; tone?: 'success' | 'accent' | 'danger'; label: string; spin?: boolean }> = {
  waiting: { icon: 'circle', label: 'Not started' },
  working: { icon: 'loader-circle', tone: 'accent', label: 'Working', spin: true },
  done: { icon: 'circle-check', tone: 'success', label: 'Done' },
  failed: { icon: 'circle-x', tone: 'danger', label: 'Failed' },
};

export function drawMoving(body: HTMLElement, s: Screen, id: string): void {
  const { databases: db } = s;
  const last = db.moves.get(id);
  const left = db.unfinished(id);
  const app = db.apps().find((a) => a.id === id)?.name ?? id;
  const box = body.createDiv({ cls: 'deploy-form' });
  if (!last && !left) return void ui.emptyState(box, `${app} is not being moved.`);
  // Without `last`, Helenite was closed during the move.
  const where = !last ? 'the database it had' : last.from.at === 'here' ? 'the database on this Mac' : `the database in ${db.host(last.from.host).name}`;
  const { move } = last ?? {};
  if (left) {
    const why = move ? /[.!?]$/.test(move.error) ? move.error : `${move.error}.` : 'Helenite was closed before the move was done.';
    ui.callout(box, { tone: 'danger', text: `${why} ${app} still uses ${where}, and nothing in it changed.` });
  }
  const steps = box.createDiv();
  for (const x of move?.steps ?? []) {
    const l = LOOK[x.state];
    const sub = x.id === 'stranger' && x.state === 'done' && s.compact ? 'Refused, as it should be' : x.note;
    ui.listRow(steps, { title: x.title, icon: l.icon, iconTone: l.tone, iconLabel: l.label, spin: l.spin, ...(sub ? { sub, tooltip: `${x.title}\n${x.note}` } : {}) }).addClass('deploy-step');
  }
  if (move?.state === 'working') box.createDiv({ cls: 'deploy-fact', text: `${app} still uses ${where}.` });
  if (move?.state === 'done') box.createDiv({ cls: 'deploy-fact', text: `${app} uses the database ${last!.draft.to === 'here' ? 'on this Mac' : `in ${db.host(last!.draft.to).name}`} now. ${last!.from.at === 'here' ? 'The one on this Mac' : `The one in ${db.host(last!.from.host).name}`} is kept as a backup.` });

  const end = ui.toolbar(box);
  end.addClass('deploy-end');
  const button = (text: string, onClick: () => unknown, primary = false) => {
    const b = ui.button(end, { text, ...(primary ? { variant: 'primary' as const } : {}), onClick });
    b.el.dataset.deployFocus = text;
    return b;
  };
  if (move?.state === 'working') {
    const stop = button(move.stops ? 'Stopping…' : 'Stop', () => move.stop());
    // The switch is one write: there is nothing to stop in it.
    stop.setDisabled(move.stops || move.steps.at(-1)!.state === 'working');
  } else if (move?.state === 'done') button('Show databases', () => s.go({ screen: 'databases' }), true);
  else if (left) {
    const made = db.record(id, 'making');
    if (made && Object.keys(made.made).length) {
      button('Remove what was made', () => ui.confirm(s.app, {
        title: `Remove what was made in ${db.host(made.host).name}?`,
        message: `${made.name} is deleted there, with the rows that were copied. ${app} keeps ${where}.`,
        action: 'Remove', danger: true,
        onConfirm: async () => {
          await db.removeUnfinished(id);
          s.go({ screen: 'databases' });
        },
      }));
    }
    const again = button('Try again', async () => {
      again.setBusy(true);
      try {
        await db.start(left);
      } catch (e) {
        again.setBusy(false);
        ui.notice((e as Error).message, { kind: 'error' });
      }
    }, true);
  }
}
