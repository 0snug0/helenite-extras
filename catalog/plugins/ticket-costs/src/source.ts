// Reads the Usage and Work queue plugins. Both are Helenite's own and neither is a documented API, so every step is
// guarded: with one off, or shaped differently, the view says which it needs.
import { ticketCosts, type CostCall, type CostTicket, type TicketCost } from './costs';

interface Ledger {
  all(): readonly CostCall[];
  whenReady(): Promise<void>;
  onChange(fn: () => void): () => void;
  status?: string;
  loadError?: string;
  importing?: boolean;
  reload?(): Promise<void>;
}

interface Queue {
  snapshot: { tickets: readonly CostTicket[]; all?: readonly CostTicket[] };
  openTicket?(id: string): Promise<boolean>;
}

export type Status =
  | { kind: 'loading' }
  | { kind: 'missing'; plugins: string[] }
  | { kind: 'error'; text: string }
  | { kind: 'ready' };

/** The least time between two readings: an import records in many batches. */
export const EVERY = 3000;

export class CostSource {
  status: Status = { kind: 'loading' };
  costs: TicketCost[] = [];
  private ledger: Ledger | null = null;
  private off: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private lastRead = -Infinity;
  private drawn = '';

  constructor(private getPlugin: (id: string) => any, private changed: () => void, private wanted: () => boolean = () => true) {}

  private findLedger(): Ledger | null {
    const l = this.getPlugin('core-usage')?.ledger;
    return typeof l?.all === 'function' && typeof l.whenReady === 'function' && typeof l.onChange === 'function' ? l : null;
  }

  private findQueue(): Queue | null {
    const q = this.getPlugin('core-work-queue');
    return Array.isArray(q?.snapshot?.tickets) ? q : null;
  }

  /** Follows the Usage plugin that is running now. Cheap: called on a timer, so a plugin turned on or off is noticed. */
  check(): void {
    const ledger = this.findLedger();
    if (ledger !== this.ledger) {
      this.off?.();
      this.ledger = ledger;
      this.off = ledger?.onChange(() => this.schedule()) ?? null;
      void ledger?.whenReady().then(() => this.schedule(), () => this.schedule());
      this.schedule();
    } else if ((this.status.kind === 'missing') !== (!ledger || !this.findQueue())) this.schedule();
  }

  /** Reads soon: at once, or when `EVERY` has passed since the last reading. */
  schedule(): void {
    if (this.timer !== undefined || !this.wanted()) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.read();
    }, Math.max(0, this.lastRead + EVERY - Date.now()));
  }

  read(): void {
    this.lastRead = Date.now();
    const queue = this.findQueue();
    const ledger = this.findLedger();
    try {
      this.status = this.statusOf(ledger, queue);
      if (this.status.kind === 'ready') this.costs = this.match(ledger!, queue!);
    } catch (e) {
      this.status = { kind: 'error', text: `Could not read the costs: ${e instanceof Error ? e.message : String(e)}` };
    }
    const now = JSON.stringify([this.status, this.status.kind === 'ready' ? this.costs : 0]);
    if (now === this.drawn) return;
    this.drawn = now;
    this.changed();
  }

  private statusOf(ledger: Ledger | null, queue: Queue | null): Status {
    const plugins = [...(ledger ? [] : ['Usage']), ...(queue ? [] : ['Work queue'])];
    if (plugins.length) return { kind: 'missing', plugins };
    if (ledger!.status === 'loading' || (ledger!.importing && !ledger!.all().length)) return { kind: 'loading' };
    if (ledger!.status === 'failed') return { kind: 'error', text: `Could not read Usage: ${ledger!.loadError ?? 'unknown error'}` };
    return { kind: 'ready' };
  }

  /** Matched against the whole queue, so a session shared with another project's ticket is split, then cut to this vault's. */
  private match(ledger: Ledger, queue: Queue): TicketCost[] {
    const { tickets, all } = queue.snapshot;
    const costs = ticketCosts(Array.isArray(all) && all.length ? all : tickets, ledger.all());
    const mine = new Set(tickets.map((t) => t.id));
    return costs.filter((c) => mine.has(c.id));
  }

  /** Tries again after an error: a ledger that failed to load reads its files again. */
  retry(): void {
    if (this.ledger?.status === 'failed') void this.ledger.reload?.();
    this.schedule();
  }

  async openTicket(id: string): Promise<boolean> {
    const queue = this.findQueue();
    return typeof queue?.openTicket === 'function' && !!(await queue.openTicket(id).catch(() => false));
  }

  stop(): void {
    this.off?.();
    this.off = null;
    this.ledger = null;
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
