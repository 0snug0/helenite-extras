import { describe, expect, it } from 'vitest';
import { findDuplicates, matchPair, normalizeTitle, similarity, toMeetingNote, type MeetingNote } from '../src/match';
import { DEFAULTS, globToRegExp, isMeeting, mergeSettings, parseList } from '../src/settings';

const keys = DEFAULTS;
const note = (path: string, fm: Record<string, unknown> = {}, ctime = 0): MeetingNote => toMeetingNote(path, { Date: '2026-03-04', ...fm }, ctime, keys);

describe('normalizeTitle', () => {
  it('ignores case, the separators writers swap and a date prefix', () => {
    const forms = ['20260304-Acme __ Corp - Demo', '20260304-Acme <> Corp - Demo', 'Acme_Corp - Demo', 'acme-corp: demo', '2026-03-04 Acme — Corp – Demo'];
    expect(new Set(forms.map(normalizeTitle))).toEqual(new Set(['acme corp demo']));
    expect(normalizeTitle('20260304-re_Invent recap')).toBe(normalizeTitle('re-Invent recap'));
    expect(normalizeTitle('Q3/Q4 planning')).toBe('q3 q4 planning');
  });

  it('keeps a number that only starts like a date', () => {
    expect(normalizeTitle('2026 planning')).toBe('2026 planning');
  });
});

describe('similarity', () => {
  it('is 1 for titles that differ only by separators, and low for different meetings', () => {
    expect(similarity('Acme __ Corp - Demo', 'Acme <> Corp - Demo')).toBe(1);
    expect(similarity('AcmeCorp Demo', 'Acme Corp - Demo')).toBe(1);
    expect(similarity('Acme Corp - Demo', 'Acme Corp - Demo follow up')).toBeGreaterThan(0.7);
    expect(similarity('Acme Corp - Demo', 'Globex weekly sync')).toBeLessThan(0.3);
  });
});

describe('matchPair', () => {
  it('pairs by event id on the same date, or when one note has no date', () => {
    expect(matchPair(note('Meetings/a.md', { 'Event-id': 'evt1' }), note('Meetings/b.md', { 'Event-id': 'evt1' }))?.reason).toBe('event-id');
    expect(matchPair(note('Meetings/a.md', { 'Event-id': 'evt1' }), note('Meetings/b.md', { 'Event-id': 'evt1', Date: '' }))?.reason).toBe('event-id');
  });

  it('does not pair occurrences of a recurring event on different dates', () => {
    expect(matchPair(note('Meetings/a.md', { 'Event-id': 'evt1' }), note('Meetings/b.md', { 'Event-id': 'evt1', Date: '2026-03-11' }))).toBeNull();
  });

  it('pairs by start time within the window on the same date', () => {
    const a = note('Meetings/20260304-Standup.md', { Start: '10:00' });
    expect(matchPair(a, note('Meetings/20260304-Daily.md', { Start: '10:15' }))?.reason).toBe('time');
    expect(matchPair(a, note('Meetings/20260304-Daily.md', { Start: '10:25' }))).toBeNull();
    expect(matchPair(a, note('Meetings/20260304-Daily.md', { Start: '10:25' }), { timeWindow: 30 })?.reason).toBe('time');
  });

  it('pairs by title on the same date when times are missing or far apart', () => {
    const a = note('Meetings/20260304-Acme __ Corp - Demo.md', { 'Event-id': 'evt1', Start: '09:00' });
    const b = note('Meetings/20260304-Acme <> Corp - Demo.md', { 'Event-id': '' });
    const c = matchPair(a, b);
    expect(c?.reason).toBe('title');
    expect(c?.score).toBe(1);
    expect(matchPair(a, note('Meetings/20260305-Acme <> Corp - Demo.md', { Date: '2026-03-05' }))).toBeNull();
  });

  it('uses aliases as titles', () => {
    const a = note('Meetings/20260304-Untitled.md', { Alias: ['Acme Corp - Demo'] });
    expect(matchPair(a, note('Meetings/20260304-Acme_Corp - Demo.md'))?.reason).toBe('title');
  });

  it('does not pair two different event ids by time alone', () => {
    const a = note('Meetings/x.md', { 'Event-id': 'e1', Start: '10:00' });
    expect(matchPair(a, note('Meetings/y.md', { 'Event-id': 'e2', Start: '10:00' }))).toBeNull();
  });

  it('leaves out parts kept apart and pairs the user kept separate', () => {
    const a = note('Meetings/20260304-Demo.md', { Start: '10:00' });
    expect(matchPair(a, note('Meetings/20260304-Demo part 2.md', { Start: '10:00', 'Part-Kept': true }))).toBeNull();
    expect(matchPair(a, note('Meetings/20260304-Demo part 2.md', { Start: '10:00', 'Part-Of': '[[20260304-Demo]]' }))).toBeNull();
    expect(matchPair(a, note('Meetings/20260304-Demo copy.md', { Start: '10:00', 'Merge-Kept': ['[[20260304-Demo]]'] }))).toBeNull();
    expect(matchPair(note('Meetings/20260304-Demo.md', { Start: '10:00', 'Merge-Kept': '[[Meetings/20260304-Demo copy|copy]]' }), note('Meetings/20260304-Demo copy.md', { Start: '10:00' }))).toBeNull();
  });

  it('reads the date from the file name when the property is missing', () => {
    const a = toMeetingNote('Meetings/20260304-Acme Demo.md', {}, 0, keys);
    expect(a.date).toBe('2026-03-04');
    expect(matchPair(a, toMeetingNote('Meetings/20260304-Acme-Demo.md', {}, 0, keys))?.reason).toBe('title');
  });

  it('reads times in several forms', () => {
    expect(note('a.md', { Start: '9:05' }).start).toBe('09:05');
    expect(note('a.md', { Start: '9:05 PM' }).start).toBe('21:05');
    expect(note('a.md', { Start: 'soon' }).start).toBe('');
  });
});

describe('findDuplicates', () => {
  it('lists each pair once, newest date first', () => {
    const notes = [
      note('Meetings/20260304-Acme __ Corp - Demo.md', { 'Event-id': 'e1', Start: '09:00' }),
      note('Meetings/20260304-Acme <> Corp - Demo.md', { Start: '09:00' }),
      note('Meetings/20260304-Globex sync.md', { Start: '15:00' }),
      note('Meetings/20260310-re_Invent recap.md', { Date: '2026-03-10', 'Event-id': 'e9' }),
      note('Meetings/20260310-re-Invent recap.md', { Date: '2026-03-10', 'Event-id': 'e9' }),
    ];
    const pairs = findDuplicates(notes);
    expect(pairs.map((p) => [p.date, p.reason])).toEqual([
      ['2026-03-10', 'event-id'],
      ['2026-03-04', 'time'],
    ]);
    expect(pairs[1]).toMatchObject({ a: 'Meetings/20260304-Acme <> Corp - Demo.md', b: 'Meetings/20260304-Acme __ Corp - Demo.md', minutes: 0 });
  });

  it('finds nothing in an empty vault', () => {
    expect(findDuplicates([])).toEqual([]);
  });
});

describe('settings', () => {
  it('fills missing and wrongly typed values from the defaults', () => {
    const s = mergeSettings({ timeWindow: 30, sources: 'nope', generator: 'llm', command: 5 });
    expect(s.timeWindow).toBe(30);
    expect(s.sources).toEqual(DEFAULTS.sources);
    expect(s.generator).toBe('model-free');
    expect(s.command).toBe('claude -p');
    expect(mergeSettings(null)).toEqual(DEFAULTS);
  });

  it('reads a comma list of marker names', () => {
    expect(parseList(' zoom notes, LOCAL SUMMARY,,zoom notes ')).toEqual(['ZOOM NOTES', 'LOCAL SUMMARY']);
  });

  it('matches folders by glob', () => {
    expect(globToRegExp('Meetings/**').test('Meetings/2026/a.md')).toBe(true);
    expect(globToRegExp('Meetings/**').test('Other/a.md')).toBe(false);
    expect(globToRegExp('Meetings/*.md').test('Meetings/2026/a.md')).toBe(false);
    expect(globToRegExp('Meetings').test('Meetings/a.md')).toBe(true);
    expect(globToRegExp('').test('anything.md')).toBe(true);
  });

  it('knows a meeting by folder and type', () => {
    expect(isMeeting('Meetings/a.md', { Type: 'Meeting' }, DEFAULTS)).toBe(true);
    expect(isMeeting('Meetings/a.md', { Type: ['meeting', 'call'] }, DEFAULTS)).toBe(true);
    expect(isMeeting('Meetings/a.md', { Type: 'Person' }, DEFAULTS)).toBe(false);
    expect(isMeeting('Notes/a.md', { Type: 'Meeting' }, DEFAULTS)).toBe(false);
    expect(isMeeting('Meetings/a.md', {}, { ...DEFAULTS, typeValue: '' })).toBe(true);
  });
});
