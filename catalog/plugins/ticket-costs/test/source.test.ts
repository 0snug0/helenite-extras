import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CostSource, EVERY } from '../src/source';

const log = (session: string) => [`2026-11-02T00:00:00Z Started a session with Queue worker (session ${session}) on branch worktree-x.`];
const ticket = (id: string, session: string) => ({ id, title: id, created: '2026-11-01T00:00:00Z', log: log(session) });

function setup() {
  const listeners = new Set<() => void>();
  const calls = [{ ts: Date.UTC(2026, 10, 2, 1), model: 'claude-opus-5-6', costUsd: 1, sessionId: 's' }];
  const ledger = {
    status: 'ready', all: vi.fn(() => calls), whenReady: () => Promise.resolve(),
    onChange: (fn: () => void) => (listeners.add(fn), () => listeners.delete(fn)),
  };
  const plugins: Record<string, any> = {
    'core-usage': { ledger },
    'core-work-queue': { snapshot: { tickets: [ticket('A-1', 's')], all: [ticket('A-1', 's'), ticket('OTHER-1', 'o')] } },
  };
  const changed = vi.fn();
  const source = new CostSource((id) => plugins[id], changed);
  return { source, plugins, ledger, calls, changed, listeners, emit: () => listeners.forEach((fn) => fn()) };
}

describe('CostSource', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("reads this vault's tickets", async () => {
    const { source } = setup();
    source.check();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.status).toEqual({ kind: 'ready' });
    expect(source.costs.map((c) => [c.id, c.costUsd])).toEqual([['A-1', 1]]);
  });

  it('reads again on a change, at most once every few seconds, and redraws only for new figures', async () => {
    const { source, ledger, calls, changed, emit } = setup();
    source.check();
    await vi.advanceTimersByTimeAsync(EVERY);
    ledger.all.mockClear();
    changed.mockClear();
    for (let i = 0; i < 20; i++) {
      emit();
      await vi.advanceTimersByTimeAsync(EVERY / 10);
    }
    expect(ledger.all.mock.calls.length).toBeLessThanOrEqual(3);
    expect(changed).not.toHaveBeenCalled();
    calls.push({ ...calls[0]!, costUsd: 2 });
    emit();
    await vi.advanceTimersByTimeAsync(EVERY);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(source.costs[0]!.costUsd).toBe(3);
  });

  it('says which plugin it needs, and notices when it is turned on or replaced', async () => {
    const { source, plugins, listeners } = setup();
    const { 'core-usage': usage, 'core-work-queue': queue } = plugins;
    delete plugins['core-usage'];
    delete plugins['core-work-queue'];
    source.schedule();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.status).toEqual({ kind: 'missing', plugins: ['Usage', 'Work queue'] });
    plugins['core-usage'] = usage;
    source.check();
    await vi.advanceTimersByTimeAsync(EVERY);
    expect(source.status).toEqual({ kind: 'missing', plugins: ['Work queue'] });
    plugins['core-work-queue'] = queue;
    source.check();
    await vi.advanceTimersByTimeAsync(EVERY);
    expect(source.status).toEqual({ kind: 'ready' });
    delete plugins['core-usage'];
    source.check();
    await vi.advanceTimersByTimeAsync(EVERY);
    expect(source.status).toEqual({ kind: 'missing', plugins: ['Usage'] });
    expect(listeners.size).toBe(0);
  });

  it('waits for the ledger, and says when it could not be read', async () => {
    const { source, ledger } = setup();
    ledger.status = 'loading';
    source.check();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.status).toEqual({ kind: 'loading' });
    Object.assign(ledger, { status: 'failed', loadError: 'no such file' });
    source.schedule();
    await vi.advanceTimersByTimeAsync(EVERY);
    expect(source.status).toEqual({ kind: 'error', text: 'Could not read Usage: no such file' });
  });

  it('opens a ticket only where the queue can', async () => {
    const { source, plugins } = setup();
    expect(await source.openTicket('A-1')).toBe(false);
    plugins['core-work-queue'].openTicket = vi.fn(async () => true);
    expect(await source.openTicket('A-1')).toBe(true);
  });
});
