// Which component the reader is at, from where each section's top sits in the scroller.
import { expect, test } from "vitest";
import { SLACK, inView, scrollToSection, sectionAt } from "../src/spy.js";

const box = (top, bottom = top + 100) => ({ getBoundingClientRect: () => ({ top, bottom }) });
const section = (id, top, height = 300) => ({ dataset: { section: id }, ...box(top, top + height) });
const scroller = (o = {}) => ({ scrollTop: 0, clientHeight: 500, scrollHeight: 2000, ...box(100, 600), ...o });

test("the last section whose top has reached the scroller's top, give or take SLACK", () => {
	const all = [section("a", 100 - 400), section("b", 100 - 100), section("c", 100 + SLACK - 1), section("d", 100 + SLACK + 50)];
	expect(sectionAt(scroller(), all)).toBe("c");
	expect(sectionAt(scroller(), [section("a", 300), section("b", 600)])).toBe("a");
	expect(sectionAt(scroller(), [])).toBeNull();
});

test("scrolled to the bottom, the last section", () => {
	const all = [section("a", -200), section("b", 200), section("c", 500, 80)];
	expect(sectionAt(scroller({ scrollTop: 1500 }), all)).toBe("c");
	// a page too short to scroll is never "at the bottom"
	expect(sectionAt(scroller({ scrollHeight: 500 }), all)).toBe("a");
});

test("scrolls only the scroller, putting the section at its top", () => {
	const s = scroller({ scrollTop: 40 });
	scrollToSection(s, section("x", 350));
	expect(s.scrollTop).toBe(290);
});

test("in view while any part of it shows", () => {
	expect(inView(scroller(), section("x", 550))).toBe(true);
	expect(inView(scroller(), section("x", 600))).toBe(false);
	expect(inView(scroller(), section("x", -250, 300))).toBe(false);
	expect(inView(scroller(), section("x", -199, 300))).toBe(true);
});
