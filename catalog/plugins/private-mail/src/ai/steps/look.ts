// What a step says on its button and in its tooltip, and the pages it opens. Written here from the checked step: the agent
// writes no label, so a button always says what it does. Pure.
import { startOfDay } from '../../ui/words';
import { timeOf, type Step } from './kinds';

const DAY = 86_400_000;
const MOST_LABEL = 40;

/** "today", "Saturday" or "12 March". */
function dayName(date: string, now: number): string {
  const at = timeOf(date)!;
  const days = Math.round((at - startOfDay(now)) / DAY);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return new Date(at).toLocaleDateString(undefined, days > 1 && days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
}

const fullDay = (date: string) => new Date(timeOf(date)!).toLocaleDateString(undefined, { dateStyle: 'full' });
/** While the agent is at work, which can take half a minute. */
export const busyText = (s: Step): string => (s.kind === 'lookup' ? `Looking up ${short(s.query)}` : s.kind === 'draft_reply' ? 'Drafting a reply' : 'Saving the receipt');

const short = (s: string) => (s.length > MOST_LABEL ? `${s.slice(0, MOST_LABEL).trimEnd()}…` : s);

export function lookOf(s: Step, { now, town, saved }: { now: number; town: string; saved: boolean }): { text: string; tip: string } {
  switch (s.kind) {
    case 'lookup':
      return { text: `Look up ${short(s.query)}`, tip: `Your agent searches the web for “${s.query}”${town ? ` and knows your town, ${town}` : ''}` };
    case 'draft_reply':
      return { text: 'Draft a reply', tip: 'Your agent writes it, and you read it before you send it' };
    case 'calendar_add': {
      const time = s.time ? `, ${s.time}${s.end ? `–${s.end}` : ''}` : '';
      return { text: `Add ${dayName(s.date, now)} to my calendar`, tip: `Opens Google Calendar with “${s.title}” on ${fullDay(s.date)}${time}${s.place ? `, at ${s.place}` : ''}. You save it there.` };
    }
    case 'check_day': {
      const day = dayName(s.date, now);
      return { text: /^to/.test(day) ? `Check my day ${day}` : `Check my ${day}`, tip: `Opens Google Calendar on ${fullDay(s.date)}` };
    }
    case 'track':
      return { text: 'Track the package', tip: `Searches the web for ${s.number}` };
    case 'save_note':
      return saved ? { text: 'Open the receipt', tip: 'Opens the note it was saved in' } : { text: 'Save the receipt', tip: 'Writes this message in a note in Mail/Receipts' };
  }
}

const stamp = (at: number) => {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, '0');
  return { day: `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`, time: `T${two(d.getHours())}${two(d.getMinutes())}00` };
};

/** The page a step opens in the browser. Null: it opens none. */
export function pageOf(s: Step): string | null {
  if (s.kind === 'track') return `https://www.google.com/search?${new URLSearchParams({ q: s.number })}`;
  if (s.kind === 'check_day') return `https://calendar.google.com/calendar/r/day/${s.date.split('-').map(Number).join('/')}`;
  if (s.kind !== 'calendar_add') return null;
  const from = timeOf(s.date, s.time)!;
  let dates: string;
  if (s.time) {
    const end = s.end ? timeOf(s.date, s.end)! : 0;
    const [a, b] = [stamp(from), stamp(end > from ? end : from + 3_600_000)];
    dates = `${a.day}${a.time}/${b.day}${b.time}`;
  } else dates = `${stamp(from).day}/${stamp(startOfDay(from, 1)).day}`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: s.title, dates, ...(s.place && { location: s.place }) })}`;
}
