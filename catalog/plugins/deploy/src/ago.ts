// When something was, in words.
/** "2 hours ago"; a date after a week. */
export function ago(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return 'just now';
  const say = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'} ago`;
  if (min < 60) return say(min, 'minute');
  if (min < 24 * 60) return say(Math.floor(min / 60), 'hour');
  if (min < 7 * 24 * 60) return say(Math.floor(min / (24 * 60)), 'day');
  const d = new Date(at);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
}
