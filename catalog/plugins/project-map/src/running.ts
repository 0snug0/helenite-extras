// Which sessions are working now, as Helenite's agent bridge says. It is internal, so every step is guarded: without it
// no session is working.
export type AgentStatus = 'idle' | 'busy' | 'waiting';

export interface AgentSource {
  onStatus?(cb: (e: { sessionId: string; status: AgentStatus }) => void): () => void;
  sessions?(o?: { all?: boolean }): Promise<{ sessionId: string; status: AgentStatus; observed?: boolean }[]>;
  whenConnected?(): Promise<void>;
}

/** How long after a status the list is read again: an ended session leaves it just after its last status. */
const SETTLE_MS = 500;
/** Sessions come and go without a status too. */
const EVERY_MS = 60_000;

export class Running {
  private live = new Map<string, AgentStatus>();
  private heard = new Set<string>();
  private soon = 0;

  constructor(private source: AgentSource | undefined, private changed: () => void) {}

  /** Follows the bridge. Returns how to stop. */
  follow(): () => void {
    if (typeof this.source?.onStatus !== 'function') return () => {};
    const off = this.source.onStatus((e) => {
      this.heard.add(e.sessionId);
      window.clearTimeout(this.soon);
      this.soon = window.setTimeout(() => void this.read(), SETTLE_MS);
      if (this.live.get(e.sessionId) === e.status) return;
      this.live.set(e.sessionId, e.status);
      this.changed();
    });
    void this.read();
    void this.source.whenConnected?.().then(() => this.read()).catch(() => {});
    const timer = window.setInterval(() => void this.read(), EVERY_MS);
    return () => {
      off?.();
      window.clearTimeout(this.soon);
      window.clearInterval(timer);
    };
  }

  /** The first of a session's ids that the bridge knows says how it stands. */
  status(ids: readonly string[] | undefined): AgentStatus | undefined {
    for (const id of ids ?? []) if (this.live.has(id)) return this.live.get(id);
    return undefined;
  }

  private async read(): Promise<void> {
    this.heard.clear();
    const list = await Promise.resolve(this.source?.sessions?.({ all: true })).catch(() => null);
    if (!Array.isArray(list)) return;
    const next = new Map<string, AgentStatus>();
    // A status the process has not said itself (it was only just adopted) says nothing.
    for (const x of list) if (x.observed) next.set(x.sessionId, x.status);
    // One that came while the list was read is newer than the list's.
    for (const id of this.heard) next.set(id, this.live.get(id)!);
    const same = next.size === this.live.size && [...next].every(([id, s]) => this.live.get(id) === s);
    this.live = next;
    if (!same) this.changed();
  }
}
