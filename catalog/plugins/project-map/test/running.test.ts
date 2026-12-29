import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Running, type AgentSource, type AgentStatus } from '../src/running';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Listed = { sessionId: string; status: AgentStatus; observed?: boolean }[];

function bridge(list: Listed) {
  let say: (e: { sessionId: string; status: AgentStatus }) => void = () => {};
  const source: AgentSource = { onStatus: (cb) => ((say = cb), () => {}), sessions: async () => list };
  return { source, say: (sessionId: string, status: AgentStatus) => say({ sessionId, status }), set: (next: Listed) => void (list = next) };
}

describe('Running', () => {
  it('reads who works, follows their status and forgets a session that ended', async () => {
    const b = bridge([{ sessionId: 's1', status: 'busy', observed: true }, { sessionId: 's2', status: 'busy' }]);
    const changed = vi.fn();
    const r = new Running(b.source, changed);
    const stop = r.follow();
    await vi.advanceTimersByTimeAsync(0);
    expect([r.status(['x', 's1']), r.status(['s2']), r.status(undefined)]).toEqual(['busy', undefined, undefined]);
    b.say('s1', 'waiting');
    expect(r.status(['s1'])).toBe('waiting');
    b.set([]);
    await vi.advanceTimersByTimeAsync(600);
    expect(r.status(['s1'])).toBeUndefined();
    expect(changed).toHaveBeenCalledTimes(3);
    stop();
  });

  it('says nothing works without the bridge, or with one that fails', async () => {
    expect(new Running(undefined, () => {}).follow()).toBeTypeOf('function');
    const r = new Running({ onStatus: () => () => {}, sessions: () => Promise.reject(new Error('gone')) }, () => {});
    const stop = r.follow();
    await vi.advanceTimersByTimeAsync(0);
    expect(r.status(['s1'])).toBeUndefined();
    stop();
  });
});
