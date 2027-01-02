// The screens of the view. Which one shows is view state, so Back and Forward walk them. Pure, so it is tested alone.

export const SCREENS = ['inbox', 'message', 'compose', 'settings', 'spam', 'commands'] as const;
export type Screen = (typeof SCREENS)[number];

export interface Route {
  screen: Screen;
  /** The message a message or compose screen is about. */
  id?: string;
}

/** Any saved or passed state as a route. An unknown screen, or a message screen with no message, is the inbox. */
export function toRoute(state: unknown): Route {
  const s = (state ?? {}) as { screen?: unknown; id?: unknown };
  const screen = SCREENS.find((x) => x === s.screen) ?? 'inbox';
  const id = (screen === 'message' || screen === 'compose') && typeof s.id === 'string' && s.id ? s.id : undefined;
  if (screen === 'message' && !id) return { screen: 'inbox' };
  return id ? { screen, id } : { screen };
}
