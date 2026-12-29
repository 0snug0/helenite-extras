// CSV in and out of a base. Bringing one in says how many rows it will write before it writes any.
import { TFile, type App } from 'obsidian';
import { ui } from 'helenite';
import { parseCsv, planCsv, toCsv, type Plan } from '../csv';
import { newId } from '../file/base-file';
import { MOST_COLUMNS, type BringIn, type D1Store } from '../store/d1';
import type { Column, Row } from '../store/rows';

/** Rows Cloudflare writes in a day for nothing. */
const FREE_WRITES = 100_000;
const OTHER = '\u0000other';
const n = (x: number) => x.toLocaleString();
const rowsText = (x: number) => `${n(x)} ${x === 1 ? 'row' : 'rows'}`;

export async function bringIn(app: App, store: D1Store, have: Column[], addColumns: (added: Column[]) => Promise<void>): Promise<number | null> {
  let plan: Plan | null = null;
  let job: BringIn = { top: null, written: 0 };
  let started = false;
  return ui.dialog<number>(app, {
    title: 'Bring in a CSV',
    render: (body, ctx) => {
      const files = app.vault.getFiles().filter((f: TFile) => /^(csv|tsv)$/i.test(f.extension)).sort((a: TFile, b: TFile) => b.stat.mtime - a.stat.mtime);
      const field = ui.field(body, { label: 'File', fill: true });
      const about = body.createDiv();
      const chooser = body.createEl('input', { type: 'file', attr: { accept: '.csv,.tsv,text/csv', hidden: '', 'aria-label': 'CSV file' } });
      const say = () => {
        about.empty();
        const go = ctx.button('go')!;
        go.setDisabled(!plan);
        go.setText(plan ? `Bring in ${rowsText(plan.rows.length)}` : 'Bring in');
        if (!plan) return;
        const kv = [{ key: 'Will be written', value: rowsText(plan.rows.length) }, { key: 'Columns', value: plan.columns.map((c) => c.name).join(', ') }];
        if (plan.added.length) kv.push({ key: 'New columns', value: plan.added.map((c) => c.name).join(', ') });
        ui.keyValue(about, kv);
        if (plan.rows.length > FREE_WRITES / 10) ui.callout(about, { tone: 'info' as never, text: `Cloudflare writes ${n(FREE_WRITES)} rows a day for nothing. This needs ${n(plan.rows.length)} of them.` });
      };
      const use = async (name: string, read: () => Promise<string>) => {
        plan = null;
        job = { top: null, written: 0 };
        ctx.setError(null);
        try {
          const p = planCsv(parseCsv(await read()), have, () => newId('c'));
          if (have.length + p.added.length > MOST_COLUMNS) throw new Error(`An online base holds ${MOST_COLUMNS} columns. This would make ${have.length + p.added.length}.`);
          plan = p;
        } catch (e) {
          ctx.setError(`${name}: ${(e as Error).message}`);
        }
        say();
      };
      const useFile = (path: string) => {
        const f = app.vault.getAbstractFileByPath(path);
        if (f instanceof TFile) void use(f.name, () => app.vault.read(f));
      };
      let picked = files[0]?.path ?? '';
      const drop = files.length ? ui.dropdown(field.control, {
        options: [...files.map((f: TFile) => ({ value: f.path, text: f.path })), { value: OTHER, text: 'Choose another file…' }],
        value: picked,
        onChange: (v) => {
          if (v !== OTHER) return useFile((picked = v));
          drop!.setValue(picked);
          chooser.click();
        },
      }) : null;
      if (!drop) ui.button(field.control, { text: 'Choose a file…', icon: 'folder-open', onClick: () => chooser.click() });
      chooser.addEventListener('change', () => {
        const f = chooser.files?.[0];
        if (!f) return;
        field.setHint(f.name);
        void use(f.name, () => f.text());
      });
      queueMicrotask(() => {
        say();
        if (picked) useFile(picked);
      });
    },
    actions: [{
      text: 'Bring in',
      id: 'go',
      variant: 'primary',
      onClick: async (ctx) => {
        if (!plan) return;
        const total = plan.rows.length;
        try {
          if (!started && plan.added.length) await addColumns(plan.added);
          started = true;
          await store.addMany(plan.rows, { start: job, progress: (done) => ctx.button('go')?.setText(`${n(done)} of ${n(total)}`) });
        } catch (e) {
          ctx.button('go')?.setText('Go on');
          throw new Error(`${n(job.written)} of ${rowsText(total)} are written. ${(e as Error).message}`);
        }
        ctx.close(total);
      },
    }],
  });
}

/** Writes the rows to a new file beside the base. Never over one that is there. */
export async function saveCsv(app: App, base: TFile, columns: Column[], rows: Row[]): Promise<void> {
  const folder = base.parent && !base.parent.isRoot() ? `${base.parent.path}/` : '';
  let path = '';
  for (let i = 1; !path || app.vault.getAbstractFileByPath(path); i++) path = `${folder}${base.basename}${i > 1 ? ` ${i}` : ''}.csv`;
  await app.vault.create(path, toCsv(columns, rows));
  ui.notice(`${rowsText(rows.length)} saved to ${path}`, { kind: 'success' });
}
