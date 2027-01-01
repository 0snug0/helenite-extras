import { describe, expect, it } from 'vitest';
import { SCREENS, toRoute } from '../src/route';

describe('toRoute', () => {
  it('keeps each screen, with an id only where it means something', () => {
    for (const screen of SCREENS) expect(toRoute({ screen, id: 'm1' }).screen).toBe(screen);
    expect(toRoute({ screen: 'compose', id: 'm1' })).toEqual({ screen: 'compose', id: 'm1' });
    expect(toRoute({ screen: 'spam', id: 'm1' })).toEqual({ screen: 'spam' });
  });

  it('falls back to the inbox', () => {
    for (const bad of [undefined, null, {}, { screen: 'nope' }, { screen: 'message' }, { screen: 'message', id: 3 }]) {
      expect(toRoute(bad)).toEqual({ screen: 'inbox' });
    }
  });
});
