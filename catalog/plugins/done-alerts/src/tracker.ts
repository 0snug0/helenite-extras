// When a session finishes, and how long it worked. Pure: status events and the time in, the next state out.

export interface StatusChange {
  sessionId: string;
  tabId?: string;
  status: 'idle' | 'busy' | 'waiting';
  why: string;
}

/** `worked`: ms banked before the running stretch. `since`: when that stretch began, null while it waits for the user. */
export interface Work { worked: number; since: number | null }

export type Sessions = ReadonlyMap<string, Work>;

export interface Step {
  sessions: Sessions;
  /** Set when the event ended a turn: how long the session has worked. The work is kept until `settle`. */
  finished?: number;
}

/** A finished turn, as Claude Code (`Stop`) and the other agents' chat views say it. */
const FINISHED = new Set(['Stop', 'chat view']);

/** Compacting happens in the middle of a turn and reads as idle: it ends nothing. */
const MID_TURN = 'SessionStart(compact)';

const total = (w: Work, now: number) => w.worked + (w.since === null ? 0 : now - w.since);

export function step(sessions: Sessions, e: StatusChange, now: number): Step {
  const work = sessions.get(e.sessionId);
  const next = new Map(sessions);
  if (e.status === 'busy') {
    // A stretch already running keeps its start: the first busy after idle is what counts.
    if (!work || work.since === null) next.set(e.sessionId, { worked: work?.worked ?? 0, since: now });
  } else if (e.status === 'waiting') {
    if (work) next.set(e.sessionId, { worked: total(work, now), since: null });
  } else if (e.why !== MID_TURN) {
    // The clock runs on until the finish is confirmed: helpers still at work are the session still working.
    if (FINISHED.has(e.why)) return { sessions, ...(work ? { finished: total(work, now) } : {}) };
    next.delete(e.sessionId);
  }
  return { sessions: next };
}

/** The finish was real: the next turn starts from nothing. */
export function settle(sessions: Sessions, sessionId: string): Sessions {
  const next = new Map(sessions);
  next.delete(sessionId);
  return next;
}
