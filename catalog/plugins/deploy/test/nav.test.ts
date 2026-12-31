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

test('the form is opened with an app picked', () => {
  expect(parseState({ screen: 'new', folder: 'Apps/Media' })).toEqual({ screen: 'new', folder: 'Apps/Media' });
  expect(parseState({ screen: 'new', folder: 3 })).toEqual({ screen: 'new' });
  expect(parseState({ screen: 'online', folder: 'Apps/Media' })).toEqual({ screen: 'online' });
});

test('the limits of an account are a screen', () => {
  expect(parseState({ screen: 'usage', account: 'abc' })).toEqual({ screen: 'usage', account: 'abc' });
  expect(parseState({ screen: 'usage' })).toEqual({ screen: 'online' });
});

test('an address of the user’s own has its form and its Check', () => {
  expect(parseState({ screen: 'domain', id: 'media-sync' })).toEqual({ screen: 'domain', id: 'media-sync' });
  expect(parseState({ screen: 'domain', id: 'media-sync', host: 'tools.example.com' })).toEqual({ screen: 'domain', id: 'media-sync', host: 'tools.example.com' });
  expect(parseState({ screen: 'domain' })).toEqual({ screen: 'online' });
});
