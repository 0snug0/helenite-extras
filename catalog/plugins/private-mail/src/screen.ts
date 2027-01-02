// What a screen and a slot section get to draw with.
import type PrivateMailPlugin from './main';
import type { Route } from './route';
import type { Slot } from './slots';

/** For a section of the message screen, or under a message in the list. */
export interface MessageContext {
  id: string;
  go(route: Route): void;
  redraw(): void;
}

/** For the section under a Newsletters bundle of the inbox. */
export interface NewslettersContext {
  /** The messages in the bundle. */
  ids: string[];
  go(route: Route): void;
  redraw(): void;
}

export interface Slots {
  message: Slot<MessageContext>;
  /** Under each message in the inbox list. */
  row: Slot<MessageContext>;
  newsletters: Slot<NewslettersContext>;
}

/** What a view keeps of the inbox while another screen shows. Neither is a screen, so Back does not walk them. */
export interface InboxMemory {
  /** The keys of the open bundles. */
  open: Set<string>;
  query: string;
}

/** A screen that draws itself again in place. One that does not return this is drawn afresh, and only when it asks. */
export interface ScreenHandle {
  /** Called when mail, a mark or the last check changed: every 5 minutes at least, so keep what was typed. */
  refresh(): void;
  /** The screen is going away. */
  stop?(): void;
}

export interface ScreenContext {
  plugin: PrivateMailPlugin;
  inbox: InboxMemory;
  route: Route;
  slots: Slots;
  go(route: Route): void;
  /** Draws the screen again, keeping its scroll position. */
  redraw(): void;
}
