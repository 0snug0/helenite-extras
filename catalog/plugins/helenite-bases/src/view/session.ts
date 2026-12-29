// The rows a view has read, with the edits that are on their way. Edits go one at a time, so a second one on a row
// starts from what the first one left.
import type { Cache } from '../store/cache';
import { CloudError, type Trouble } from '../store/cloudflare';
import { arrange, Stale, type Column, type Row, type Sort, type Store, type Value } from '../store/rows';

export const PAGE = 200;

export interface Asked {
  search: string;
  group?: Sort;
  sort: Sort[];
}

interface Pending {
  id: string;
  column: string;
  value: Value;
}

export interface SessionEvents {
  changed(): void;
  /** Someone else changed the row first. */
  stale(before: Row, e: Stale): void;
  failed(message: string, again: () => void): void;
}

export class Session {
  rows: Row[] = [];
  more = false;
  matching = 0;
  all = 0;
  state: 'loading' | 'ready' = 'loading';
  trouble: { kind: Trouble; message: string } | null = null;
  /** The rows are the last ones read, at this time: Cloudflare was not reached. */
  keptAt: number | null = null;
  readAt = 0;
  savedAt = 0;
  private pending: Pending[] = [];
  private queue: Promise<unknown> = Promise.resolve();
  private turn = 0;
  private asked: Asked = { search: '', sort: [] };

  constructor(readonly store: Store, private events: SessionEvents, private o: { columns: () => Column[]; cache?: Cache; table?: string } = { columns: () => [] }) {}

  get saving(): boolean {
    return this.pending.length > 0;
  }

  /** The rows with the edits that are not confirmed yet. */
  shown(): Row[] {
    if (!this.pending.length) return this.rows;
    return this.rows.map((r) => {
      const mine = this.pending.filter((p) => p.id === r.id);
      return mine.length ? { ...r, values: { ...r.values, ...Object.fromEntries(mine.map((p) => [p.column, p.value])) } } : r;
    });
  }

  /** Reads from the top, as many rows as are shown now. */
  async read(asked: Asked, o: { keep?: boolean } = {}): Promise<void> {
    const turn = ++this.turn;
    this.asked = asked;
    const size = o.keep ? Math.max(PAGE, Math.min(this.rows.length, 1000)) : PAGE;
    // What is on its way is written first, so it is in what is read.
    await this.queue;
    if (turn !== this.turn) return;
    try {
      const page = await this.store.read({ ...asked, after: [], size });
      if (turn !== this.turn) return;
      this.rows = page.rows;
      this.more = page.more;
      this.matching = page.matching ?? page.rows.length;
      this.all = page.all ?? Math.max(this.all, this.matching);
      this.trouble = null;
      this.keptAt = null;
      this.readAt = Date.now();
      if (!asked.search) this.keep();
    } catch (e) {
      if (turn !== this.turn) return;
      this.troubled(e);
      await this.showKept(turn);
      if (turn !== this.turn) return;
    }
    this.state = 'ready';
    this.events.changed();
  }

  private troubled(e: unknown): void {
    this.trouble = { kind: e instanceof CloudError ? e.trouble : 'other', message: (e as Error).message };
  }

  private async showKept(turn: number): Promise<void> {
    const kept = this.o.table && this.trouble?.kind !== 'gone' ? await this.o.cache?.get(this.o.table) : null;
    if (turn !== this.turn) return;
    if (!kept) {
      if (this.trouble?.kind === 'gone') this.rows = [];
      if (this.rows.length) this.keptAt = this.readAt;
      return;
    }
    this.rows = arrange(kept.rows, this.asked, this.o.columns());
    this.more = false;
    this.matching = this.rows.length;
    this.all = kept.matching;
    this.keptAt = kept.at;
  }

  private keep(): void {
    if (this.o.table && this.o.cache && !this.asked.search) void this.o.cache.put(this.o.table, { at: Date.now(), rows: this.rows.slice(0, 1000), matching: this.all });
  }

  private reading: Promise<void> | null = null;
  readMore(): Promise<void> {
    if (!this.more || this.state !== 'ready' || this.keptAt) return Promise.resolve();
    this.reading ??= this.next().finally(() => (this.reading = null));
    return this.reading;
  }

  private async next(): Promise<void> {
    const turn = this.turn;
    await this.queue;
    try {
      const page = await this.store.read({ ...this.asked, after: this.rows, size: PAGE });
      if (turn !== this.turn) return;
      const have = new Set(this.rows.map((r) => r.id));
      this.rows = [...this.rows, ...page.rows.filter((r) => !have.has(r.id))];
      this.more = page.more;
      this.keep();
    } catch (e) {
      if (turn !== this.turn) return;
      this.more = false;
      this.troubled(e);
    }
    this.events.changed();
  }

  /** Runs after what is on its way. What it throws is the caller's. */
  private after<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job);
    this.queue = run.catch(() => {});
    return run;
  }

  edit(id: string, column: Column, value: Value): Promise<void> {
    const mine: Pending = { id, column: column.id, value };
    this.pending.push(mine);
    this.events.changed();
    let before: Row | undefined;
    return this.after(async () => {
      before = this.rows.find((r) => r.id === id);
      if (!before) return;
      this.put(await this.store.set(before, column, value));
      this.saved();
    }).catch((e) => {
      if (e instanceof Stale && before) {
        if (e.now) this.put(e.now);
        else this.drop(id);
        this.keep();
        this.events.stale(before, e);
        return;
      }
      // The rows on screen are still good; the next read says whether Cloudflare is there.
      if (e instanceof CloudError && e.trouble !== 'other') this.troubled(e);
      this.events.failed((e as Error).message, () => void this.edit(id, column, value));
    }).finally(() => {
      this.pending.splice(this.pending.indexOf(mine), 1);
      this.events.changed();
    });
  }

  private put(row: Row): void {
    this.rows = this.rows.map((r) => (r.id === row.id ? { ...row, values: { ...r.values, ...row.values } } : r));
  }
  private drop(id: string): void {
    const had = this.rows.length;
    this.rows = this.rows.filter((r) => r.id !== id);
    const gone = had - this.rows.length;
    this.matching = Math.max(0, this.matching - gone);
    this.all = Math.max(0, this.all - gone);
  }
  private saved(): void {
    this.savedAt = Date.now();
    this.trouble = null;
    this.keep();
  }

  async add(values: Record<string, Value>): Promise<Row> {
    const row = await this.after(() => this.store.add(values));
    if (!this.rows.some((r) => r.id === row.id)) {
      this.rows = [row, ...this.rows];
      this.matching++;
      this.all++;
    }
    this.saved();
    this.events.changed();
    return row;
  }

  async remove(id: string): Promise<void> {
    await this.after(async () => {
      const row = this.rows.find((r) => r.id === id);
      if (row) await this.store.remove(row);
    });
    this.drop(id);
    this.saved();
    this.events.changed();
  }

  /** Every row the view would show, for a CSV. */
  async everything(asked: Asked): Promise<Row[]> {
    await this.queue;
    const rows: Row[] = [];
    for (let more = true; more; ) {
      const page = await this.store.read({ ...asked, after: rows, size: 1000 });
      rows.push(...page.rows);
      more = page.more && page.rows.length > 0;
    }
    return rows;
  }
}
