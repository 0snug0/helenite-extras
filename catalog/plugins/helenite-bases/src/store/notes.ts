// A base's rows as notes: their properties, read from Helenite's index and written back one at a time.
import { TFile, type App, type CachedMetadata } from 'obsidian';
import type { Filter, Subject } from '../file/filter';
import { arrange, compare, isEmpty, sameValue, Stale, text, type Column, type ColumnType, type Page, type Query, type Row, type Store, type Value } from './rows';

export const FILE_COLUMNS: Record<string, { name: string; type: ColumnType }> = {
  'file.name': { name: 'Name', type: 'text' },
  'file.basename': { name: 'Name without its ending', type: 'text' },
  'file.path': { name: 'Path', type: 'text' },
  'file.folder': { name: 'Folder', type: 'text' },
  'file.ext': { name: 'Extension', type: 'text' },
  'file.size': { name: 'Size', type: 'number' },
  'file.tags': { name: 'Tags in the note', type: 'list' },
  'file.ctime': { name: 'Created', type: 'date' },
  'file.mtime': { name: 'Changed', type: 'date' },
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const localTime = (ms: number): string => {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16).replace('T', ' ');
};

function tagsOf(cache: CachedMetadata | null): string[] {
  const own = cache?.frontmatter?.tags ?? cache?.frontmatter?.tag;
  const listed = Array.isArray(own) ? own : typeof own === 'string' ? own.split(/[,\s]+/) : [];
  return [...new Set([...(cache?.tags ?? []).map((t) => t.tag), ...listed.filter((t) => typeof t === 'string' && t)].map((t: string) => t.replace(/^#/, '')))];
}

export class NoteStore implements Store {
  readonly kind = 'notes';
  private found: TFile[] | null = null;
  constructor(private app: App, private o: { filters: Filter[]; columns: () => Column[]; limit?: number }) {}

  private properties(file: TFile): Record<string, Value> {
    const { position: _, ...own } = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, Value>;
    return own;
  }

  private value(file: TFile, own: Record<string, Value>, id: string): Value | undefined {
    if (id.startsWith('note.')) return own[id.slice(5)];
    switch (id) {
      case 'file.name': return file.name;
      case 'file.basename': return file.basename;
      case 'file.path': return file.path;
      case 'file.folder': return file.parent?.isRoot() ? '' : (file.parent?.path ?? '');
      case 'file.ext': return file.extension;
      case 'file.size': return file.stat.size;
      case 'file.ctime': return localTime(file.stat.ctime);
      case 'file.mtime': return localTime(file.stat.mtime);
      case 'file.tags': return tagsOf(this.app.metadataCache.getFileCache(file));
      default: return undefined;
    }
  }

  private subject(file: TFile): Subject {
    const own = this.properties(file);
    return {
      tags: tagsOf(this.app.metadataCache.getFileCache(file)),
      folder: String(this.value(file, own, 'file.folder')),
      has: (p) => p in own,
      value: (id) => this.value(file, own, id),
    };
  }

  /** The notes this base's filters let through. One they cannot judge is shown: the view names the part that is not read. */
  files(): TFile[] {
    // One drawing asks many times: the answer is kept until it is done.
    if (!this.found) queueMicrotask(() => (this.found = null));
    return (this.found ??= this.app.vault.getMarkdownFiles().filter((f) => {
      const s = this.subject(f);
      return this.o.filters.every((x) => x.test(s) !== false);
    }));
  }

  private row(file: TFile): Row {
    const own = this.properties(file);
    const ids = this.o.columns().map((c) => c.id);
    return { id: file.path, version: file.stat.mtime, values: Object.fromEntries(['file.name', ...ids].map((id) => [id, this.value(file, own, id) ?? null])) };
  }

  async read(q: Query): Promise<Page> {
    const all = this.files().map((f) => this.row(f));
    const sort = q.sort.length ? q.sort : [{ column: 'file.name', dir: 'asc' as const }];
    const found = arrange(all, { ...q, sort }, this.o.columns()).slice(0, this.o.limit);
    const rows = found.slice(q.after.length, q.after.length + q.size);
    return { rows, more: q.after.length + rows.length < found.length, matching: found.length, all: all.length };
  }

  private file(row: Row): TFile {
    const file = this.app.vault.getAbstractFileByPath(row.id);
    if (!(file instanceof TFile)) throw new Error('This note was moved or deleted.');
    return file;
  }

  async set(row: Row, column: Column, value: Value): Promise<Row> {
    const file = this.file(row);
    const key = column.id.slice(5);
    await this.app.fileManager.processFrontMatter(file, (own: Record<string, Value>) => {
      // Thrown from in here, so the note is not written at all.
      if (!sameValue(own[key], row.values[column.id])) throw new Stale(value, column, { ...row, values: { ...row.values, [column.id]: own[key] ?? null } });
      if (value === null) {
        // An emptied property stays, as it does when it is emptied in the note.
        if (key in own) own[key] = null;
      } else own[key] = value;
    });
    return { ...row, version: file.stat.mtime, values: { ...row.values, [column.id]: value } };
  }

  /** Makes the note with what the base's filters ask of it, so it shows up here. */
  async add(values: Record<string, Value>): Promise<Row> {
    const seeds = this.o.filters.map((f) => f.seed);
    const name = String(values['file.name'] ?? '').replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '') || 'Untitled';
    const folder = seeds.find((s) => s.folder)?.folder ?? '';
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    let path = '';
    for (let n = 1; !path || this.app.vault.getAbstractFileByPath(path); n++) path = `${folder ? `${folder}/` : ''}${name}${n > 1 ? ` ${n}` : ''}.md`;
    const own: Record<string, Value> = Object.assign({}, ...seeds.map((s) => s.values));
    const tags = [...new Set(seeds.flatMap((s) => s.tags))];
    if (tags.length) own.tags = [...new Set([...(Array.isArray(own.tags) ? own.tags : isEmpty(own.tags) ? [] : [own.tags!]), ...tags])];
    for (const [id, v] of Object.entries(values)) if (id.startsWith('note.') && !isEmpty(v)) own[id.slice(5)] = v;
    const file = await this.app.vault.create(path, '');
    if (Object.keys(own).length) await this.app.fileManager.processFrontMatter(file, (fm) => void Object.assign(fm, own));
    return { id: file.path, version: file.stat.mtime, values: { 'file.name': file.name, ...Object.fromEntries(Object.entries(own).map(([k, v]) => [`note.${k}`, v])) } };
  }

  async remove(row: Row): Promise<void> {
    await this.app.fileManager.trashFile(this.file(row));
  }

  /** Every property of these notes, the most used first. */
  propertyNames(): string[] {
    const used = new Map<string, number>();
    for (const f of this.files()) for (const key of Object.keys(this.properties(f))) used.set(key, (used.get(key) ?? 0) + 1);
    return [...used].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([key]) => key);
  }

  /** The different values a property has, for a menu and a board's lanes. */
  valuesOf(key: string): string[] {
    const seen = new Set<string>();
    for (const f of this.files()) {
      const v = this.properties(f)[key];
      if (!isEmpty(v) && typeof v !== 'object') seen.add(text(v));
    }
    return [...seen].sort((a, b) => compare(a, b));
  }

  /** A property's type: the one set in Helenite, else the one its values have. */
  typeOf(key: string): ColumnType {
    const set = (this.app as unknown as { metadataTypeManager?: { getAssignedType?(k: string): string | null } }).metadataTypeManager?.getAssignedType?.(key);
    const named: Record<string, ColumnType> = { number: 'number', checkbox: 'checkbox', date: 'date', multitext: 'list', tags: 'list', aliases: 'list', text: 'text' };
    if (set && named[set]) return named[set]!;
    const seen = new Set<ColumnType>();
    for (const f of this.files()) {
      const v = this.properties(f)[key];
      if (isEmpty(v)) {
        if (Array.isArray(v)) seen.add('list');
        continue;
      }
      seen.add(Array.isArray(v) ? (v.some((x) => x && typeof x === 'object') ? 'object' : 'list') : typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'checkbox' : typeof v === 'object' ? 'object' : DAY.test(String(v)) ? 'date' : 'text');
    }
    // Mixed values are kept as they are written: as text.
    return seen.size === 1 ? [...seen][0]! : seen.has('object') ? 'object' : 'text';
  }
}
