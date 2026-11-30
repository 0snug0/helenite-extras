import { test } from "node:test";
import assert from "node:assert/strict";
import { clockLabel, dayLabel, dayOf, isoWeek, rangeStart, startOfWeek, ymd } from "../src/lib/dates.js";

test("ISO weeks, including the year edges", () => {
	assert.equal(isoWeek(new Date(2026, 10, 30)), "2026-W49");
	assert.equal(isoWeek(new Date(2026, 10, 29)), "2026-W48");
	assert.equal(isoWeek(new Date(2027, 0, 1)), "2026-W53");
	assert.equal(isoWeek(new Date(2024, 11, 30)), "2025-W01");
});

test("week and month windows", () => {
	assert.equal(ymd(startOfWeek(new Date(2026, 10, 29))), "2026-11-23", "Sunday belongs to the week that began on Monday");
	assert.equal(ymd(startOfWeek(new Date(2026, 10, 30))), "2026-11-30");
	assert.equal(rangeStart("week", new Date(2026, 10, 30)), "2026-11-23", "last week's Monday");
	assert.equal(rangeStart("week", new Date(2026, 11, 3)), "2026-11-23");
	assert.equal(rangeStart("month", new Date(2026, 10, 30)), "2026-10-30");
	assert.equal(rangeStart("month", new Date(2026, 2, 31)), "2026-03-03", "no Feb 31: JavaScript rolls over");
});

test("frontmatter dates and labels", () => {
	assert.equal(dayOf("2026-11-02"), "2026-11-02");
	assert.equal(dayOf("2026-11-02T09:30:00"), "2026-11-02");
	assert.equal(dayOf(["2026-11-02"]), "2026-11-02");
	assert.equal(dayOf(new Date(Date.UTC(2026, 10, 2))), "2026-11-02");
	assert.equal(dayOf("soon"), "");
	assert.equal(dayLabel("2026-11-30"), "Mon Nov 30");
	assert.equal(clockLabel("13:05"), "1:05 PM");
	assert.equal(clockLabel("00:30"), "12:30 AM");
});
