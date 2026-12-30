/** A stored date as a short label: "Today", "29 Dec", or with its year when that is not this year. */
export function dayLabel(iso, now = new Date()) {
	const day = new Date(iso);
	if (day.toDateString() === now.toDateString()) return "Today";
	const year = day.getFullYear() === now.getFullYear() ? undefined : "numeric";
	return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year }).format(day);
}
