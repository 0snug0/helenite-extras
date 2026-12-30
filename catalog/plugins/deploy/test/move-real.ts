// What is asked of a gateway in the runtime it goes online in, the same for both hosts.
import { expect, it } from 'vitest';
import { callOnce } from '../src/db/client';
import type { Hosted } from '../src/db/host';
import type { HostId } from '../src/db/helenite';
import { APP } from './db-stage';
import type { FakeHost, stage as Stage } from './move-stage';

export function realGateway(real: () => { address: string; setKeys(h: Pick<Hosted, 'keys'>): void | Promise<void> }, id: HostId, stage: typeof Stage, _: typeof FakeHost, more?: Partial<FakeHost>): void {
  it('takes an app’s database, value for value, lets others in, and gives it back', async () => {
    const t = await stage(2_500);
    try {
      const host = t[id];
      Object.assign(host, more, {
        make: async (h: Hosted, saved: () => Promise<void>) => { h.address = real().address; h.made.database = 'yes'; await saved(); },
        setKeys: async (h: Hosted) => real().setKeys(h),
      });
      // Real waits here: a new list takes a moment to count.
      (t.databases as any).o.sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.min(ms, 300)));
      const before = await t.helenite.rows();
      const moved = await t.move(id);
      expect(moved.error).toBe('');
      expect(moved.sent).toBe(5_000);
      expect(await t.helenite.rows()).toEqual(before);

      const code = await t.databases.letIn(APP, 'Ana');
      const { k: key } = JSON.parse(Buffer.from(code.slice(12), 'base64url').toString());
      const one = async (sql: string, values: unknown[] = [], tables: string[] = []) => (await callOnce(real().address, 'batch', { statements: [[sql, values]], tables }, { key })).results[0];
      // Deleting a book takes its rating along; the count is of the books, as in the local file.
      expect(await one('delete from books where id = ?', ['b7'], ['books', 'ratings'])).toEqual({ changes: 1 });
      expect(await one('select count(*) as n from ratings where book_id = ?', ['b7'])).toEqual([{ n: 0 }]);
      await expect(one('insert into ratings values (?, ?, ?, ?, ?)', ['x', 'nobody', 3, 1, 'x'], ['ratings'])).rejects.toMatchObject({ code: 'constraint' });
      expect((await callOnce(real().address, 'state', {}, { key })).changes).toMatchObject({ books: 1, ratings: 1 });
      await expect(callOnce(real().address, 'phase', { to: 'closed' }, { key })).rejects.toMatchObject({ code: 'not-owner' });

      const now = await t.helenite.rows();
      expect((await t.move('here')).error).toBe('');
      expect(await t.helenite.rows()).toEqual(now);
      expect(now.books).toHaveLength(2_499);
      await expect(one('select 1 as x')).rejects.toMatchObject({ code: 'moved' });
    } finally {
      t.end();
    }
  }, 120_000);
}
