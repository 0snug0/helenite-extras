// Plan and ship: the queue's dialogs and cards, the design doc blocks and the browser's tab menu.
const DIALOG = ['.hel-modal', '.modal'];

/** Fills the throwaway queue once, stopped, so no session ever starts. */
export async function seedQueue(s) {
  s.tickets ??= await s.eval(async () => {
    const q = window.app.plugins.plugins['core-work-queue'];
    await q.setRunning(false);
    const vault = q.self.id;
    const add = (title, o = {}) => q.store.add({ title, vault, by: 'user', status: 'backlog', ...o });
    const ask = {
      background: 'The reminders need a time of day. Nothing else is blocked.',
      questions: [{ question: 'When should the watering reminder arrive?', options: [{ label: '7 in the morning', description: 'Before the day gets warm.', recommended: true }, { label: '6 in the evening', description: 'After work.' }] }],
    };
    const needs = await add('Add watering reminders', { status: 'review', body: 'Say which beds need water each morning.', note: `Needs you: [ask] ${JSON.stringify(ask)}` });
    const goal = await add('Plan the whole growing season', { kind: 'initiative', body: 'One place for sowing, watering and harvest.' });
    await add('Sowing calendar', { parent: goal.id, status: 'ready' });
    await add('Harvest log', { parent: goal.id });
    await add('Frost warnings', { parent: goal.id });
    const one = await add('Sort seeds by sowing month', { status: 'testing' });
    const two = await add('Show the bed number on each crop', { status: 'testing' });
    await add('Print a planting sheet', { status: 'ready' });
    await q.refresh?.();
    return { needs: needs.id, goal: goal.id, batch: [one.id, two.id], project: vault };
  });
  return s.tickets;
}

async function ticket(s, id, where = 'dialog') {
  await s.eval((i, w) => void window.app.plugins.plugins['core-work-queue'].openTicket(i, w), id, where);
  await s.sleep(2000);
}

export const ship = [
  {
    name: 'ship/add-ticket',
    async run(s, n) {
      await seedQueue(s);
      await s.command('work-queue:new-ticket');
      await s.sleep(1000);
      await s.page.type('Remind me to water the north bed');
      await s.shot(n, { of: DIALOG });
    },
  },
  {
    name: 'ship/add-ticket-advanced',
    async run(s, n) {
      await seedQueue(s);
      await s.command('work-queue:new-ticket');
      await s.sleep(1000);
      await s.click('.hel-modal button, .hel-modal [role=button], .hel-modal summary', 'Advanced');
      await s.shot(n, { of: DIALOG });
    },
  },
  {
    name: 'ship/needs-answer',
    async run(s, n) {
      const t = await seedQueue(s);
      await ticket(s, t.needs);
      await s.shot(n, { of: DIALOG });
    },
  },
  {
    name: 'ship/initiative',
    async run(s, n) {
      const t = await seedQueue(s);
      await ticket(s, t.goal, 'tab');
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'ship/test-batch',
    async run(s, n) {
      const t = await seedQueue(s);
      await s.command('work-queue:open');
      await s.sleep(1500);
      await s.eval((ids, project) => {
        const q = window.app.plugins.plugins['core-work-queue'];
        q.lane.refresh = async () => {};
        const batch = { id: 4, project, tickets: ids, phase: 'testing', startedAt: new Date(Date.now() - 192000).toISOString(), runs: 1, keptBoth: [] };
        Object.defineProperty(q.lane, 'view', { configurable: true, get: () => ({
          version: 'demo', runsAtOnce: 1, draining: false, pauses: [], restartReady: [], projects: [], batches: [batch],
          tickets: ids.map((ticket, i) => ({ project, ticket, branch: ticket.toLowerCase(), head: 'abc1234', pr: i + 1, phase: 'testing', batch: 4 })),
        }) });
        q.redraw();
      }, t.batch, t.project);
      await s.sleep(1200);
      await s.shot(n, { of: ['.mod-root [data-batch]'], pad: 8 });
    },
  },
  {
    name: 'ship/review-card',
    async run(s, n) {
      await s.note('Sessions/Design review.md');
      await s.sleep(1500);
      await s.shot(n, { of: ['.mod-root [data-ask-card]'], pad: 12 });
    },
  },
  {
    name: 'ship/doc-blocks',
    async run(s, n) {
      await s.note('Designs/Seed tracker.md');
      await s.sleep(5000);
      await s.shot(n, { of: ['.mod-root .markdown-preview-sizer'], pad: 8 });
    },
  },
  {
    name: 'ship/browser-menu',
    async run(s, n) {
      await s.command('web-browser:new-tab');
      await s.sleep(2500);
      await s.click('.mod-root .workspace-tab-header.is-active', undefined, 'right');
      await s.shot(n, { of: ['.menu', '.mod-root .workspace-tab-header-container', '.mod-root .view-header'], pad: 8 });
    },
  },
];
