// What a screen and a slot section get to draw with.
import type { Route } from './route';
import type { Slot } from './slots';

/** For a section of the message screen. */
export interface MessageContext {
  id: string;
  go(route: Route): void;
  redraw(): void;
}

/** For the section under the Newsletters bundle of the inbox. */
export interface NewslettersContext {
  go(route: Route): void;
  redraw(): void;
}

export interface Slots {
  message: Slot<MessageContext>;
  newsletters: Slot<NewslettersContext>;
}

export interface ScreenContext {
  route: Route;
  slots: Slots;
  go(route: Route): void;
  /** Draws the screen again, keeping its scroll position. */
  redraw(): void;
}
