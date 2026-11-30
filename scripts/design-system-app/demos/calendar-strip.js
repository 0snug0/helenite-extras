const today = new Date(2026, 10, 25);
el.append(ui.calendarStrip({
  start: new Date(2026, 10, 23), today, selected: '2026-11-26',
  events: [{ date: '2026-11-24', title: 'Review' }, ...[1, 2, 3, 4].map((n) => ({ date: '2026-11-27', title: 'Release ' + n }))],
  onSelect: (day, events) => ui.notice(day + ': ' + events.length + ' events'),
}).el);
