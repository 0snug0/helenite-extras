// The times the snooze menu offers. Pure.

export interface SnoozeTime {
  title: string;
  at: number;
}

export function snoozeTimes(now: number): SnoozeTime[] {
  const d = new Date(now);
  const on = (days: number, hour: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour).getTime();
  /** The next such weekday (0 is Sunday) at that hour: today, when the hour is still to come. */
  const next = (weekday: number, hour: number) => {
    const days = (weekday - d.getDay() + 7) % 7;
    return on(days, hour) > now ? on(days, hour) : on(days + 7, hour);
  };
  const evening = on(0, 18);
  const times: SnoozeTime[] = [
    evening > now ? { title: 'Later today', at: evening } : { title: 'In 3 hours', at: now + 3 * 3_600_000 },
    { title: 'Tomorrow', at: on(1, 8) },
    { title: 'Saturday', at: next(6, 9) },
    { title: 'Monday', at: next(1, 8) },
  ];
  // On a Sunday, Tomorrow is Monday.
  return times.filter((t, i) => times.findIndex((x) => x.at === t.at) === i);
}
