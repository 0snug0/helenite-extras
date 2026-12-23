// Finding in one note tab: holds the bar and its words, and moves them when you switch between reading and editing.
import type { EditorView, Panel } from '@codemirror/view';
import type { MarkdownView } from 'obsidian';
import { FindBar } from './bar';
import { EditingPlace } from './editing';
import { countText, wordsOf } from './match';
import type { Place } from './place';
import { ReadingPlace } from './reading';

export class Finder {
  private bar: FindBar;
  private editing: EditingPlace;
  private reading: ReadingPlace;
  private place: Place | null = null;
  private words = '';

  constructor(private view: MarkdownView, private cm: EditorView) {
    const report = (total: number, at: number): void => this.bar.setCount(countText(this.words, total, at));
    this.bar = new FindBar(view.containerEl.ownerDocument, {
      query: (words) => {
        this.words = words;
        this.place?.find(words);
      },
      step: (dir) => this.place?.step(dir),
      close: () => this.close(),
    });
    this.editing = new EditingPlace(cm, report);
    this.reading = new ReadingPlace(view.previewMode.containerEl, report);
  }

  private current(): Place {
    return this.view.getMode() === 'preview' ? this.reading : this.editing;
  }

  /** Cmd+F: shows the bar, or goes back to its box. Selected words go in the box. */
  open(): void {
    const place = this.current();
    const selected = this.bar.focused ? '' : wordsOf(place.selected());
    if (!this.place) this.words = selected;
    else if (selected) this.words = selected;
    if (this.place !== place) this.show(place);
    this.bar.setWords(this.words);
    if (selected || !this.words) place.start();
    if (selected) place.find(this.words);
    this.bar.focus();
  }

  private show(place: Place): void {
    this.place?.unmount();
    this.place = place;
    place.mount(this.bar.frame, this.bar.el);
  }

  /** The tab may have switched between reading and editing: the bar goes along, and the note stays where it is. */
  follow(): void {
    const place = this.current();
    if (!this.place || this.place === place) return;
    const focused = this.bar.focused;
    this.show(place);
    place.start();
    place.find(this.words, true);
    if (focused) this.bar.input.focus();
  }

  close(): void {
    const { place } = this;
    if (!place) return;
    this.drop();
    place.focus();
  }

  /** Takes the bar and its marks away and leaves the focus alone. */
  drop(): void {
    const { place } = this;
    this.place = null;
    this.words = '';
    this.bar.setWords('');
    this.bar.setCount('');
    place?.unmount();
    this.bar.frame.remove();
  }

  panel(): Panel | null {
    return this.editing.panel();
  }

  has(cm: EditorView): boolean {
    return this.cm === cm;
  }
}
