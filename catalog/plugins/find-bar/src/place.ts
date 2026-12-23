/** Where the bar finds: the editor, or Reading view. Both answer the same calls, so the bar works the same in each. */
export interface Place {
  /** Shows the bar here, in its frame at the top of the note. */
  mount(frame: HTMLElement, bar: HTMLElement): void;
  /** Takes the bar and every mark away. */
  unmount(): void;
  /** The selected text, if it is in the note. */
  selected(): string;
  /** Remembers where to look from: the selection when it is on screen, else the top of what is on screen. */
  start(): void;
  /** Marks every match and goes to the first from the start. `still` leaves the note where it is scrolled. */
  find(words: string, still?: boolean): void;
  step(dir: 1 | -1): void;
  focus(): void;
}

/** Told after every change: how many matches there are and which one you are on, from 0 (-1 for none). */
export type Report = (total: number, at: number) => void;

/** A match closer than this to the top or bottom edge is moved to the middle: the bar may be over it. */
export const EDGE = 56;
