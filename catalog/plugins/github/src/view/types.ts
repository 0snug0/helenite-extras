// What a screen needs from the view that draws it.
import type { Markdown } from '../markdown';
import type { GithubState } from '../nav';

export interface ScreenEnv {
  /** Draw the compact design (side panel, or under 400px). */
  compact: boolean;
  md: Markdown;
  /** Moves to another screen: a view state, so Back and Forward walk it. */
  go(state: GithubState): void;
  /** Marks an element as a scroll area whose position survives a redraw and Back. */
  scrollArea(el: HTMLElement, name: string): void;
  retry(): void;
  /** What was opened on this screen, kept across a redraw and across Back: a key, and how much of it was drawn. */
  kept: Map<string, number>;
}
