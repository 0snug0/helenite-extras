import { expect, test } from 'vitest';
import { parseState } from '../src/nav';

test('the state an agent opens the form with is kept, and anything else becomes a screen that works', () => {
  expect(parseState({ screen: 'move', move: { app: 'reading-list', to: 'supabase' } })).toEqual({ screen: 'move', move: { app: 'reading-list', to: 'supabase', place: '' } });
  expect(parseState({ screen: 'move', move: { app: 'reading-list', to: 'elsewhere' } })).toEqual({ screen: 'move' });
  expect(parseState({ screen: 'move-check' })).toEqual({ screen: 'move' });
  expect(parseState({ screen: 'db-people', app: 'chores' })).toEqual({ screen: 'db-people', app: 'chores' });
  expect(parseState({ screen: 'moving' })).toEqual({ screen: 'online' });
  expect(parseState({ screen: 'databases' })).toEqual({ screen: 'databases' });
  expect(parseState(null)).toEqual({ screen: 'online' });
});
