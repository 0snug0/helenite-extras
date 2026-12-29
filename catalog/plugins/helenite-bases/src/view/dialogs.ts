// The dialogs a base opens: a whole row, a refused edit, the columns.
import { ui, type MenuItemSpec } from 'helenite';
import type { App } from 'obsidian';
import { isEmpty, parseTyped, sameValue, text, type Column, type ColumnType, type Row, type Stale, type Value } from '../store/rows';
import { shownText } from './cell';

const said = (v: Value | undefined) => (isEmpty(v) ? 'Empty' : shownText(v));

/** Every value of one row, for a board and a narrow pane. Gives back the ones that changed, or null. */
export async function editRow(app: App, title: string, row: Row, columns: Column[], readOnly: boolean): Promise<Map<Column, Value> | null> {
  const inputs = new Map<Column, () => string>();
  const fields = new Map<Column, ReturnType<typeof ui.field>>();
  return ui.dialog<Map<Column, Value>>(app, {
    title,
    cancel: readOnly ? 'Close' : 'Cancel',
    render: (body) => {
      for (const c of columns) {
        const now = row.values[c.id];
        if (readOnly) {
          ui.keyValue(body, [{ key: c.name, value: said(now) }]);
          continue;
        }
        const field = ui.field(body, { label: c.name, fill: true });
        fields.set(c, field);
        if (c.type === 'choice' || c.type === 'checkbox') {
          const options = c.type === 'checkbox' ? ['true', 'false'] : [...new Set([...(c.options ?? []), text(now)])].filter(Boolean);
          const d = ui.dropdown(field.control, { options: [{ value: '', text: 'No value' }, ...options.map((o) => ({ value: o, text: c.type === 'checkbox' ? (o === 'true' ? 'Yes' : 'No') : o }))], value: text(now) });
          inputs.set(c, () => d.el.value);
        } else {
          const long = c.type === 'text' && (text(now).length > 60 || text(now).includes('\n'));
          const day = c.type === 'date' && (isEmpty(now) || /^\d{4}-\d{2}-\d{2}$/.test(text(now)));
          const input = long ? ui.textInput(field.control, { value: text(now), multiline: true }) : ui.textInput(field.control, { value: text(now), type: day ? 'date' : 'text' });
          inputs.set(c, () => input.value);
        }
      }
    },
    actions: readOnly ? [] : [{
      text: 'Save',
      variant: 'primary',
      onClick: (ctx) => {
        const out = new Map<Column, Value>();
        let wrong = false;
        for (const [c, read] of inputs) {
          fields.get(c)!.setError(null);
          if (read() === text(row.values[c.id])) continue;
          try {
            out.set(c, parseTyped(read(), c, row.values[c.id]));
          } catch (e) {
            wrong = true;
            fields.get(c)!.setError((e as Error).message);
          }
        }
        if (!wrong) ctx.close(out);
      },
    }],
  });
}

/** An edit that was refused, with both values. True to write yours over what is there now. */
export async function conflict(app: App, name: string, before: Row, e: Stale, online: boolean, columns: Column[]): Promise<boolean> {
  const { now, column, mine } = e;
  if (!now) {
    await ui.dialog(app, {
      title: 'This row was deleted',
      cancel: 'Close',
      render: (body) => {
        body.createEl('p', { text: `“${name}” was deleted on another computer, so your change was not saved.` });
        ui.keyValue(body, [{ key: `Your ${column.name}`, value: said(mine) }]);
      },
    });
    return false;
  }
  const others = columns.filter((c) => c.id !== column.id && !sameValue(before.values[c.id], now.values[c.id]));
  return (await ui.dialog<true>(app, {
    title: online ? 'This row changed on another computer' : 'This note changed',
    cancel: 'Keep theirs',
    render: (body) => {
      body.createEl('p', { text: `“${name}” changed after you read it, so your ${column.name} was not saved.` });
      ui.keyValue(body, [
        { key: 'Yours', value: said(mine) },
        { key: online ? 'Online now' : 'In the note now', value: said(now.values[column.id]) },
        ...others.map((c) => ({ key: `${c.name} changed too`, value: `${said(before.values[c.id])} → ${said(now.values[c.id])}` })),
      ]);
    },
    actions: [{ text: 'Use mine', variant: 'primary', onClick: (ctx) => ctx.close(true) }],
  })) === true;
}

const TYPES: { value: ColumnType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'checkbox', label: 'Yes or no' },
  { value: 'choice', label: 'Choice' },
];

/** The name, type and choices of an online column. */
export async function columnForm(app: App, have: Column | null, taken: string[]): Promise<Pick<Column, 'name' | 'type' | 'options'> | null> {
  let nameInput: { value: string };
  let choiceInput: { value: string };
  let type: ColumnType = have?.type ?? 'text';
  return ui.dialog<Pick<Column, 'name' | 'type' | 'options'>>(app, {
    title: have ? `Edit ${have.name}` : 'Add a column',
    render: (body) => {
      const name = ui.field(body, { label: 'Name', fill: true });
      nameInput = ui.textInput(name.control, { value: have?.name ?? '' });
      const kind = ui.field(body, { label: 'Type', fill: true });
      const choices = ui.field(body, { label: 'Choices', hint: 'One on each line, in order. A board has a lane for each.', fill: true });
      const show = (v: string) => {
        type = v as ColumnType;
        choices.el.toggle(v === 'choice');
      };
      ui.dropdown(kind.control, { options: TYPES.map((t) => ({ value: t.value as string, text: t.label })), value: type, onChange: show });
      choiceInput = ui.textInput(choices.control, { multiline: true, rows: 4, value: (have?.options ?? []).join('\n') });
      show(type);
    },
    actions: [{
      text: have ? 'Save' : 'Add',
      variant: 'primary',
      onClick: (ctx) => {
        const name = nameInput.value.trim();
        const options = [...new Set(choiceInput.value.split('\n').map((s) => s.trim()).filter(Boolean))];
        if (!name) return ctx.setError('Enter a name.');
        if (taken.some((t) => t.toLowerCase() === name.toLowerCase() && t !== have?.name)) return ctx.setError(`There is a column called ${name} already.`);
        if (type === 'choice' && !options.length) return ctx.setError('Enter at least one choice.');
        ctx.close({ name, type, ...(type === 'choice' ? { options } : {}) });
      },
    }],
  });
}

/** Which columns show. `menu` and `add` are there for the columns that can be changed. */
export async function pickColumns(app: App, o: { columns: Column[]; shown: string[]; addLabel: string; add: () => Promise<Column | null>; menu?: (c: Column, redraw: (columns: Column[]) => void) => MenuItemSpec[] }): Promise<string[] | null> {
  let shown = [...o.shown];
  let columns = o.columns;
  return ui.dialog<string[]>(app, {
    title: 'Columns',
    render: (body) => {
      const list = body.createDiv({ cls: 'bases-columns' });
      const draw = () => {
        list.empty();
        for (const c of columns) {
          const line = list.createDiv({ cls: 'bases-columns-row' });
          ui.toggle(line, { value: shown.includes(c.id), label: c.name, hint: c.type === 'formula' ? 'A formula: not supported' : undefined, onChange: (on) => (shown = on ? [...shown, c.id] : shown.filter((x) => x !== c.id)) });
          if (o.menu) ui.moreButton(line, () => o.menu!(c, (next) => {
            shown = shown.filter((id) => next.some((x) => x.id === id));
            columns = next;
            draw();
          }), `${c.name} options`);
        }
      };
      draw();
      ui.button(body.createDiv(), { text: o.addLabel, icon: 'plus', variant: 'link', onClick: async () => {
        const c = await o.add();
        if (!c) return;
        if (!columns.some((x) => x.id === c.id)) columns = [...columns, c];
        if (!shown.includes(c.id)) shown = [...shown, c.id];
        draw();
      } });
    },
    actions: [{ text: 'Save', variant: 'primary', onClick: (ctx) => (shown.length ? ctx.close(shown) : ctx.setError('Show at least one column.')) }],
  });
}
