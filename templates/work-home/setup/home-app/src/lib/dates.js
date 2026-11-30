// Dates as the app uses them: plain local calendar days ("YYYY-MM-DD"), ISO weeks ("2026-W48"), and the windows the
// Customers page groups by. No library: the frame has no moment or Luxon, and these are all it needs.

const pad = (n) => String(n).padStart(2, "0");

/** A Date's local calendar day, "YYYY-MM-DD". */
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DD" to a local Date at midnight, or null. */
export function parseYmd(s) {
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ""));
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export function addDays(d, n) {
	const out = new Date(d);
	out.setDate(out.getDate() + n);
	return out;
}

/** The Monday of the week `d` is in, at midnight. */
export function startOfWeek(d) {
	const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
	return addDays(day, -((day.getDay() + 6) % 7));
}

/** The ISO week of a day: "2026-W48" (weeks start on Monday; week 1 holds the year's first Thursday). */
export function isoWeek(d) {
	const day = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
	const dow = day.getUTCDay() || 7;
	day.setUTCDate(day.getUTCDate() + 4 - dow);
	const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
	const week = Math.ceil(((day - yearStart) / 86400000 + 1) / 7);
	return `${day.getUTCFullYear()}-W${pad(week)}`;
}

/**
 * The first day of a Customers window, as "YYYY-MM-DD". `week`: last week's Monday (so on a Monday the list is not
 * empty); `month`: the same day a month ago.
 */
export function rangeStart(range, today) {
	if (range === "month") {
		const d = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
		return ymd(d);
	}
	return ymd(addDays(startOfWeek(today), -7));
}

/**
 * A frontmatter date as "YYYY-MM-DD": a string ("2026-11-02", "2026-11-02T09:00"), a Date, or a list holding one.
 * Anything else is "".
 */
export function dayOf(value) {
	const v = Array.isArray(value) ? value[0] : value;
	if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
	const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v ?? "").trim());
	return m ? m[1] : "";
}

/** A frontmatter date-time to milliseconds (local time when it has no zone), or NaN. */
export function timeOf(value) {
	const v = Array.isArray(value) ? value[0] : value;
	if (v instanceof Date) return v.getTime();
	const s = String(v ?? "").trim();
	if (!s) return NaN;
	return new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00` : s).getTime();
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Mon Nov 30" for a "YYYY-MM-DD". */
export function dayLabel(s) {
	const d = parseYmd(s);
	return d ? `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}` : String(s ?? "");
}

/** "Nov 30, 2026" for a "YYYY-MM-DD". */
export function dateLabel(s) {
	const d = parseYmd(s);
	return d ? `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : String(s ?? "");
}

/** "13:30" to "1:30 PM". */
export function clockLabel(hhmm) {
	const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? ""));
	if (!m) return "";
	const h = Number(m[1]);
	return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

export const MONTH_INDEX = Object.fromEntries(MONTHS.map((m, i) => [m.toLowerCase(), i]));
