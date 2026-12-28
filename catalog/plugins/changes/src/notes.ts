// Draws the comments of one file: under their lines, or at the top of the file when the line is not there any more.
import { setTooltip } from 'obsidian';
import { ui, type DiffOptions } from 'helenite';
import { anchorAt, finder, sameLine, where, type Anchor, type Comment, type Draft } from './comments';
import type { Line } from './lines';

export interface NotesHost {
  comments(): readonly Comment[];
  /** The boxes that were opened. Changed in place. */
  drafts: Draft[];
  /** Whether comments can be added and changed: there is a session to send them to. */
  can: boolean;
  put(comment: Comment): void;
  remove(comment: Comment): void;
  /** Draws the comments of every open file again. */
  redraw(): void;
}

/** What shows on one line: a comment, a box, or a comment's box in its place. */
interface Item {
  anchor: Anchor;
  comment?: Comment;
  draft?: Draft;
}

/** A drawn line, as `ui.diff` hands it over. */
type DiffPlace = Parameters<NonNullable<DiffOptions['onLine']>>[0];

const FOCUS = '[data-note-focus]';
const upper = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const nameOf = (a: Anchor) => `${a.removed ? '-' : '+'}${a.n}`;

/** Runs `draw`, then gives the focus back to what had it under `root`, with the caret where it was. False when nothing did. */
export function keepFocus(root: HTMLElement, draw: () => void): boolean {
  const had = (root.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>(FOCUS);
  const id = had && root.contains(had) ? had.dataset.noteFocus! : null;
  const box = had instanceof HTMLTextAreaElement ? { from: had.selectionStart, to: had.selectionEnd, top: had.scrollTop } : null;
  draw();
  if (!id || had!.isConnected) return !!id;
  const now = root.querySelector<HTMLElement>(`[data-note-focus="${CSS.escape(id)}"]`);
  now?.focus({ preventScroll: true });
  if (box && now instanceof HTMLTextAreaElement) {
    now.setSelectionRange(box.from, box.to);
    now.scrollTop = box.top;
  }
  return !!now;
}

export class FileNotes {
  private places = new Map<number, DiffPlace>();
  /** The lines that have something under them now. */
  private filled = new Set<number>();
  private find: (a: Anchor) => number;

  /** `top` is where comments go that have lost their line. `emptied` is called when a draw leaves nothing to show. */
  constructor(private host: NotesHost, private file: { key: string; path: string }, private lines: readonly Line[], private top: HTMLElement, private emptied?: () => void) {
    this.find = finder(lines);
  }

  private items(): Item[] {
    const { host, file } = this;
    const comments = host.comments().filter((c) => c.key === file.key);
    const open = host.drafts.filter((d) => d.open && d.key === file.key);
    // A comment that was sent while it was being edited leaves its box behind, as one for a new comment.
    const edits = (d: Draft) => comments.some((c) => c.id === d.edits);
    return [
      ...comments.map((comment): Item => ({ anchor: comment, comment, draft: open.find((d) => d.edits === comment.id) })),
      ...open.filter((d) => !edits(d)).map((draft): Item => ({ anchor: draft, draft })),
    ];
  }

  /** How many of the lines must be drawn for every comment to show. */
  reach(): number {
    return Math.max(0, ...this.items().map((i) => this.find(i.anchor) + 1));
  }

  options(): Pick<DiffOptions, 'lineAction' | 'onLine'> {
    return {
      ...(this.host.can ? { lineAction: { icon: 'message-square-plus', label: 'Comment on this line', onClick: (at) => this.toggle(at) } } : {}),
      onLine: (at) => {
        this.places.set(at.index, at);
        const line = this.lines[at.index]!;
        if (at.action && line.kind !== 'gap') {
          at.action.dataset.noteFocus = `line:${this.file.key}:${nameOf(anchorAt(this.file, line))}`;
          setTooltip(at.action, 'Comment on this line');
        }
        this.fill(at, this.items().filter((i) => this.find(i.anchor) === at.index));
      },
    };
  }

  draw(): void {
    const by = new Map<number, Item[]>();
    const items = this.items();
    for (const item of items) {
      const i = this.find(item.anchor);
      by.set(i, [...(by.get(i) ?? []), item]);
    }
    for (const [i, at] of this.places) if (by.has(i) || this.filled.has(i)) this.fill(at, by.get(i) ?? []);
    this.top.replaceChildren();
    for (const item of by.get(-1) ?? []) {
      const lost = this.top.createDiv({ cls: 'changes-lost' });
      lost.createDiv({ cls: 'changes-note', text: `${upper(where(item.anchor))} is not the same any more. It was:` });
      lost.createDiv({ cls: 'changes-code changes-was', text: item.anchor.line.trim() || '(an empty line)' });
      this.drawItem(lost, item);
    }
    if (!items.length) this.emptied?.();
  }

  private fill(at: DiffPlace, items: readonly Item[]): void {
    if (items.length || this.filled.has(at.index)) {
      const under = at.under();
      under.replaceChildren();
      for (const item of items) this.drawItem(under, item);
    }
    if (items.length) this.filled.add(at.index);
    else this.filled.delete(at.index);
    at.setPicked(items.some((i) => i.draft));
  }

  private drawItem(parent: HTMLElement, { anchor, comment, draft }: Item): void {
    if (draft) return this.drawBox(parent, draft, comment);
    if (!comment) return;
    const el = parent.createDiv({ cls: 'changes-comment' });
    ui.threadText(el.createDiv({ cls: 'changes-comment-text' }), comment.text);
    const button = (icon: string, label: string, onClick: () => void) => {
      const b = ui.button(el, { variant: 'icon', icon, label, onClick });
      b.el.dataset.noteFocus = `${label}:${comment.id}`;
      setTooltip(b.el, label);
    };
    if (this.host.can) button('pencil', 'Edit', () => this.open({ ...anchor, edits: comment.id, text: comment.text, open: true }));
    button('x', 'Remove', () => {
      this.host.remove(comment);
      this.focusLine(anchor);
    });
  }

  private drawBox(parent: HTMLElement, draft: Draft, comment?: Comment): void {
    const box = ui.composer(parent, {
      placeholder: `Comment on ${where(draft)}`,
      submitLabel: comment ? 'Save' : 'Add comment',
      submitIcon: comment ? 'check' : 'plus',
      onSubmit: (text) => {
        this.drop(draft);
        const { key, path, removed, n, line } = draft;
        this.host.put({ key, path, removed, n, line, id: comment?.id ?? crypto.randomUUID(), text: text.trim() });
        this.focusLine(draft);
      },
    });
    box.input.value = draft.text;
    box.input.dataset.noteFocus = this.boxId(draft);
    box.input.addEventListener('input', () => (draft.text = box.input.value));
    box.input.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      // An edit is given up; a new comment's text is there again when its box is opened again.
      if (comment || !draft.text.trim()) this.drop(draft);
      draft.open = false;
      this.draw();
      this.focusLine(draft);
    });
  }

  private boxId = (d: Draft) => `box:${d.key}:${d.edits ?? nameOf(d)}:${d.line}`;

  private toggle(at: DiffPlace): void {
    const line = this.lines[at.index]!;
    if (line.kind === 'gap') return;
    const anchor = anchorAt(this.file, line);
    const had = this.host.drafts.find((d) => !d.edits && sameLine(d, anchor));
    if (!had?.open) return this.open(had ?? { ...anchor, text: '', open: true });
    had.open = false;
    this.draw();
  }

  private open(draft: Draft): void {
    const { drafts } = this.host;
    // A box that was opened and left empty makes room for this one.
    for (const d of drafts) if (!d.edits && !d.text.trim()) d.open = false;
    if (!drafts.includes(draft)) drafts.push(draft);
    draft.open = true;
    this.host.redraw();
    const box = this.root()?.querySelector<HTMLTextAreaElement>(`[data-note-focus="${CSS.escape(this.boxId(draft))}"]`);
    box?.focus();
    box?.setSelectionRange(box.value.length, box.value.length);
  }

  private drop(draft: Draft): void {
    const i = this.host.drafts.indexOf(draft);
    if (i >= 0) this.host.drafts.splice(i, 1);
  }

  private root = (): HTMLElement | null => this.top.parentElement;

  /** What had the focus is gone: the line's button takes it. */
  private focusLine(anchor: Anchor): void {
    this.places.get(this.find(anchor))?.action?.focus({ preventScroll: true });
  }
}
