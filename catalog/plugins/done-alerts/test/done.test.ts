import { describe, expect, it } from 'vitest';
import { agentOf, helpersOf, notifyOf, whenThere } from '../src/host';
import { DEFAULTS, duration, message, readSettings, startedBy, wanted, type Note, type Settings } from '../src/rules';
import { step, type Sessions, type StatusChange } from '../src/tracker';
import { WAIT_MS, Watcher, type Helper } from '../src/watcher';

const MIN = 60_000;
const ev = (status: StatusChange['status'], why: string = status, sessionId = 'a'): StatusChange => ({ sessionId, tabId: `tab-${sessionId}`, status, why });

/** A watcher over a fake clock: `at` moves it and runs what is due. */
function rig(over: { helpers?: Helper[]; settings?: Partial<Settings>; note?: Note | null; inFront?: boolean } = {}) {
  let now = 0;
  const due: { at: number; run: () => void }[] = [];
  const said: { id: string; worked: number }[] = [];
  const state = { helpers: over.helpers ?? [], inFront: over.inFront ?? false };
  const watcher = new Watcher({
    now: () => now,
    later: (run, ms) => {
      const timer = { at: now + ms, run };
      due.push(timer);
      return () => void (due.includes(timer) && due.splice(due.indexOf(timer), 1));
    },
    helpers: async () => state.helpers,
    inFront: () => state.inFront,
    settings: () => ({ ...DEFAULTS, ...over.settings }),
    note: async () => over.note ?? null,
    notify: (c, _n, worked) => void said.push({ id: c.sessionId, worked }),
  });
  const at = async (ms: number, event?: StatusChange) => {
    now = ms;
    for (const t of due.filter((d) => d.at <= now)) {
      due.splice(due.indexOf(t), 1);
      t.run();
    }
    for (let i = 0; i < 5; i++) await null;
    if (event) watcher.status(event);
  };
  return { at, said, state, watcher };
}

describe('tracker', () => {
  const run = (events: [number, StatusChange][]) => {
    let sessions: Sessions = new Map();
    let finished: number | undefined;
    for (const [now, e] of events) ({ sessions, finished } = step(sessions, e, now));
    return finished;
  };

  it.each(['Stop', 'chat view'])('counts idle(%s) as finished', (why) => {
    expect(run([[0, ev('busy')], [MIN, ev('idle', why)]])).toBe(MIN);
  });

  it.each(['interrupted', 'SessionStart(startup)', 'Notification(idle_prompt)', 'DIFF_REJECTED', 'reconnect', 'no chat view'])('does not count idle(%s)', (why) => {
    expect(run([[0, ev('busy')], [MIN, ev('idle', why)]])).toBeUndefined();
    // And the next turn starts from nothing.
    expect(run([[0, ev('busy')], [MIN, ev('idle', why)], [9 * MIN, ev('busy')], [10 * MIN, ev('idle', 'Stop')]])).toBe(MIN);
  });

  it('keeps the first busy, and leaves out the time it waited for the user', () => {
    expect(run([[0, ev('busy')], [MIN, ev('busy')], [2 * MIN, ev('waiting')], [30 * MIN, ev('busy')], [31 * MIN, ev('idle', 'Stop')]])).toBe(3 * MIN);
  });

  it('runs on through a compaction', () => {
    expect(run([[0, ev('busy')], [MIN, ev('idle', 'SessionStart(compact)')], [MIN, ev('busy')], [2 * MIN, ev('idle', 'Stop')]])).toBe(2 * MIN);
  });

  it('says nothing for a finish it saw no work before', () => {
    expect(run([[0, ev('idle', 'Stop')]])).toBeUndefined();
  });
});

describe('watcher', () => {
  it('notifies ten seconds after a long enough turn', async () => {
    const r = rig();
    await r.at(0, ev('busy'));
    await r.at(2 * MIN, ev('idle', 'Stop'));
    await r.at(2 * MIN + WAIT_MS - 1);
    expect(r.said).toEqual([]);
    await r.at(2 * MIN + WAIT_MS);
    expect(r.said).toEqual([{ id: 'a', worked: 2 * MIN }]);
  });

  it('keeps two sessions apart', async () => {
    const r = rig();
    await r.at(0, ev('busy'));
    await r.at(MIN, ev('busy', 'busy', 'b'));
    await r.at(2 * MIN, ev('idle', 'Stop', 'b'));
    await r.at(2 * MIN + 1, ev('idle', 'Stop'));
    await r.at(3 * MIN);
    expect(r.said).toEqual([{ id: 'b', worked: MIN }, { id: 'a', worked: 2 * MIN + 1 }]);
  });

  it('says nothing when the session goes on within ten seconds', async () => {
    const r = rig();
    await r.at(0, ev('busy'));
    await r.at(2 * MIN, ev('idle', 'Stop'));
    await r.at(2 * MIN + 1000, ev('busy'));
    await r.at(5 * MIN);
    expect(r.said).toEqual([]);
  });

  it('waits for the next finish while a helper runs, counting the whole time', async () => {
    const r = rig({ helpers: [{ sessionId: 'a', status: 'running' }] });
    await r.at(0, ev('busy'));
    await r.at(30_000, ev('idle', 'Stop'));
    await r.at(MIN);
    expect(r.said).toEqual([]);
    r.state.helpers = [{ sessionId: 'a', status: 'done' }, { sessionId: 'b', status: 'running' }];
    await r.at(5 * MIN, ev('busy'));
    await r.at(6 * MIN, ev('idle', 'Stop'));
    await r.at(7 * MIN);
    expect(r.said).toEqual([{ id: 'a', worked: 6 * MIN }]);
  });

  it.each([
    ['Helenite is in front', { inFront: true }],
    ['it is switched off', { settings: { enabled: false } }],
    ['a ticket started it', { note: { path: 'n', origin: 'ABC-12' }, settings: { agents: true } }],
    ['an agent started it and the switch is off', { note: { path: 'n', origin: 'agent:daily' } }],
  ])('says nothing when %s', async (_why, over) => {
    const r = rig(over);
    await r.at(0, ev('busy'));
    await r.at(2 * MIN, ev('idle', 'Stop'));
    await r.at(3 * MIN);
    expect(r.said).toEqual([]);
  });

  it('says nothing after it is stopped', async () => {
    const r = rig();
    await r.at(0, ev('busy'));
    await r.at(2 * MIN, ev('idle', 'Stop'));
    r.watcher.stop();
    await r.at(3 * MIN);
    expect(r.said).toEqual([]);
  });
});

describe('rules', () => {
  it('reads who started a session', () => {
    expect([undefined, 'phone', 'agent:x', 'session:1', 'HELENITEEX-1'].map(startedBy)).toEqual(['user', 'user', 'agent', 'agent', 'ticket']);
  });

  it('applies the shortest work and the agents switch', () => {
    expect(wanted(DEFAULTS, null, MIN - 1)).toBe(false);
    expect(wanted({ ...DEFAULTS, minMinutes: 0 }, null, 1)).toBe(true);
    expect(wanted({ ...DEFAULTS, agents: true }, { path: 'n', origin: 'session:1' }, MIN)).toBe(true);
  });

  it('writes the notification', () => {
    expect(message({ path: 'n', title: 'Compare the three cabins' }, 12 * MIN + 5000, 'Trips')).toEqual({ title: 'Compare the three cabins', body: 'Done after 12 minutes, in Trips' });
    expect(message(null, MIN, 'Trips').title).toBe('Session');
    expect([duration(20_000), duration(MIN), duration(61 * MIN), duration(120 * MIN)]).toEqual(['20 seconds', '1 minute', '1 hour 1 minute', '2 hours']);
  });

  it('reads saved settings', () => {
    expect(readSettings({ enabled: false, minMinutes: 3, agents: true })).toEqual({ enabled: false, minMinutes: 1, agents: true });
  });
});

describe('host', () => {
  it('is quiet when either call is missing', async () => {
    for (const win of [undefined, {}, { helenite: {} }, { helenite: { agent: {}, app: {} } }]) {
      expect(agentOf(win)).toBeNull();
      expect(notifyOf(win)).toBeNull();
    }
    expect(await helpersOf({ onStatus: () => () => {} })).toEqual([]);
  });

  it('tries for a minute', () => {
    let tries = 0;
    let stopped = false;
    let tick = () => {};
    whenThere(() => (tries++, false), (run) => ((tick = run), () => { stopped = true; }));
    for (let i = 0; i < 30; i++) tick();
    expect([tries, stopped]).toEqual([31, true]);
  });
});
