// The "team" video (scripts/team): its story holds together, every step draws, the pointer always has something to
// point at, and its sounds are the ones its steps name. It is a video only: <Demo> does not know it.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cuesFor } from "../scripts/sound.mjs";
import { VIDEOS, VIDEO_NAMES } from "../scripts/team/index.js";
import { WIZARD_STEPS } from "../scripts/team/session.js";
import { cameraOn, measure, placeOf, pointAt } from "../scripts/team/motion.js";
import { Stage, drawStage } from "../scripts/team/Stage.jsx";
import { DEMO_NAMES, durationOf, frameAt } from "../src/index.js";

const team = VIDEOS.team;
const at = (index) => frameAt(team, index);
let win;

beforeEach(() => {
	win = document.createElement("div");
	document.body.appendChild(win);
});
afterEach(() => win.remove());

describe("the team video's story", () => {
	it("is a video only, with a title card", () => {
		expect(VIDEO_NAMES).toEqual(["team"]);
		expect(DEMO_NAMES).not.toContain("team");
		expect(team.title).toBeTruthy();
		expect(team.stage).toBe(true);
	});

	it("runs for about a minute, with captions of 45 characters at most", () => {
		const seconds = durationOf(team, 0) / 1000;
		expect(seconds).toBeGreaterThan(48);
		expect(seconds).toBeLessThan(56);
		const captions = team.steps.map((s) => s.caption).filter(Boolean);
		expect(captions.length).toBeGreaterThanOrEqual(8);
		for (const caption of captions) expect(caption.length).toBeLessThanOrEqual(45);
	});

	it("uses plain words: no caption or card speaks of pull requests, branches or merging", () => {
		const words = /pull request|\bPR\b|branch|merge|landed|commit|repo/i;
		for (const text of [team.title, team.subtitle, ...team.steps.map((s) => s.caption).filter(Boolean)]) expect(text).not.toMatch(words);
		const messages = team.steps.flatMap((s) => s.add ?? []).filter((item) => item.text).map((item) => item.text);
		for (const text of messages) expect(text).not.toMatch(/pull request|branch|merge|\.jsx|\.md/i);
		expect(team.steps.some((s) => s.set?.t20?.pr)).toBe(false);
	});

	it("keeps the tasks' work brisk: from the first task starting to all done in under ten seconds", () => {
		const start = team.steps.findIndex((s) => s.set?.k21?.state === "run");
		const end = team.steps.findIndex((s) => s.set?.k25?.state === "done");
		const ms = team.steps.slice(start, end + 1).reduce((sum, s) => sum + s.ms, 0);
		expect(ms).toBeLessThan(10000);
	});

	it("ends with everything done and the app open", () => {
		const last = at(team.steps.length - 1);
		expect(last.stage.view).toBe("app");
		expect(last.stage.running).toBe(0);
		expect(last.stage.waiting).toBe(0);
		expect(last.items.filter((i) => i.kind === "task").every((t) => t.state === "done")).toBe(true);
		expect(last.items.filter((i) => i.kind === "ticket").every((t) => t.lane === "done")).toBe(true);
	});

	it("runs the set-up task first, then three at once, then the final check", () => {
		let most = 0;
		team.steps.forEach((_, i) => {
			const frame = at(i);
			const state = Object.fromEntries(frame.items.filter((item) => item.kind === "task").map((t) => [t.id, t.state]));
			const running = Object.values(state).filter((s) => s === "run").length;
			expect(frame.stage.running, `step ${i}`).toBe(running);
			most = Math.max(most, running);
			if (["k22", "k23", "k24"].some((id) => ["run", "asks", "done"].includes(state[id]))) expect(state.k21).toBe("done");
			if (["run", "done"].includes(state.k25)) expect(["k22", "k23", "k24"].every((id) => state[id] === "done")).toBe(true);
		});
		expect(most).toBe(3);
	});

	it("follows the idea flow in its order: the line, the wizard, the note, the review, then the initiative", () => {
		const first = (test) => team.steps.findIndex((_, i) => test(at(i)));
		const has = (kind) => (frame) => frame.items.some((item) => item.kind === kind);
		const order = [has("message"), has("wizard"), has("doc"), has("review"), (frame) => frame.items.some((item) => item.init)];
		const found = order.map(first);
		expect(found.every((index) => index >= 0)).toBe(true);
		expect([...found].sort((a, b) => a - b)).toEqual(found);
		// Nothing is filed, and no session runs, before the design is approved.
		expect(at(found[4] - 1).items.some((item) => item.kind === "task")).toBe(false);
		expect(at(found[4] - 1).stage.running).toBe(0);
		// The initiative is left in Backlog: the person moves it.
		expect(at(found[4]).items.find((item) => item.init).lane).toBe("backlog");
	});
});

describe("the stage", () => {
	it("draws every step, and finds what the pointer and the camera are sent to", () => {
		team.steps.forEach((step, i) => {
			const frame = at(i);
			drawStage(win, team, frame, i ? at(i - 1) : null);
			expect(win.querySelector(".team-view")).not.toBeNull();
			const name = frame.stage.pointer;
			if (name && name !== "rest") expect(win.querySelector(`[data-p="${name}"]`), `step ${i}: ${name}`).not.toBeNull();
			if (frame.stage.zoom) expect(win.querySelector(`[data-p="${frame.stage.zoom.to}"]`), `step ${i}: zoom`).not.toBeNull();
		});
	});

	it("shows the real lanes, and Done with the latest on top", () => {
		const last = at(team.steps.length - 1);
		drawStage(win, team, { ...last, stage: { ...last.stage, view: "board" } }, null);
		expect([...win.querySelectorAll(".hel-board-lane-title")].map((n) => n.textContent)).toEqual(["Backlog", "Up next", "Working", "Done"]);
		expect([...win.querySelectorAll('[data-lane="done"] .hel-board-card')].map((n) => n.dataset.k)).toEqual(["t20", "t19"]);
	});

	it("marks what a step brought in, and only that", () => {
		const index = team.steps.findIndex((s) => s.add?.some((item) => item.id === "m5"));
		drawStage(win, team, at(index), at(index - 1));
		expect(win.querySelector('[data-k="m5"]').classList.contains("team-in")).toBe(true);
		expect(win.querySelector('[data-k="m1"]').classList.contains("team-in")).toBe(false);
	});

	it("draws the wizard's five steps and the review card, with Submit off until one is picked", () => {
		const wizard = team.steps.findIndex((s) => s.add?.some((item) => item.kind === "wizard"));
		drawStage(win, team, at(wizard + WIZARD_STEPS - 1), null);
		expect(win.querySelector(".team-wizard").textContent).toContain("Work queue initiative");
		expect(win.querySelector('[data-p="wiz-next"]').textContent).toBe("Submit");
		const review = team.steps.findIndex((s) => s.add?.some((item) => item.kind === "review"));
		drawStage(win, team, at(review), null);
		expect(win.querySelector(".team-review").textContent).toContain("Claude wants your review");
		expect(win.querySelector('[data-p="send"]').disabled).toBe(true);
		drawStage(win, team, at(review + 1), null);
		expect(win.querySelector('[data-p="send"]').disabled).toBe(false);
	});

	it("opens a question over the window, with Send answers off until one is picked", () => {
		const index = team.steps.findIndex((s) => s.add?.some((item) => item.kind === "question"));
		drawStage(win, team, at(index), null);
		expect(at(index).stage.running).toBe(2);
		expect(win.querySelector(".team-modal").textContent).toContain("Needs your answer");
		expect(win.querySelector('[data-p="send"]').disabled).toBe(true);
		drawStage(win, team, at(index + 1), null);
		expect(win.querySelector('[data-p="send"]').disabled).toBe(false);
		expect(win.querySelector('[data-p="opt-trip"]').classList.contains("is-selected")).toBe(true);
	});

	it("plays its steps once and says when it has ended", () => {
		vi.useFakeTimers();
		const onEnd = vi.fn();
		act(() => render(<Stage demo={team} onEnd={onEnd} />, win));
		expect(win.querySelector(".team-stage").dataset.step).toBe("0");
		expect(win.querySelector(".team-caption").textContent).toBe("Say what you want, in one line");
		act(() => vi.advanceTimersByTime(durationOf(team, 0) + 100));
		expect(Number(win.querySelector(".team-stage").dataset.step)).toBe(team.steps.length - 1);
		expect(onEnd).toHaveBeenCalledTimes(1);
		act(() => render(null, win));
		vi.useRealTimers();
	});
});

describe("changing one part of the app", () => {
	const menu = team.steps.findIndex((s) => s.add?.some((item) => item.kind === "menu"));
	const pie = team.steps.findIndex((s) => s.set?.app?.budget === "pie");

	it("starts from a right-click's menu in the running app, with Helenite's own two items", () => {
		drawStage(win, team, at(menu), null);
		expect(at(menu).stage.view).toBe("app");
		expect([...win.querySelectorAll(".team-menu .menu-item")].map((n) => n.textContent).slice(-2)).toEqual(["New ticket about this", "Start a session about this"]);
	});

	it("opens a session that carries a Context card, and the ask is typed there", () => {
		drawStage(win, team, at(menu + 1), null);
		expect(win.querySelector(".team-context").textContent).toContain("Budget card");
		expect(win.querySelector(".team-chat").textContent).toBe("");
	});

	it("changes the Budget card to a pie and leaves the rest of the app as it was", () => {
		expect(pie).toBeGreaterThan(menu);
		const rest = (index) => {
			drawStage(win, team, at(index), null);
			win.querySelector('[data-p="budget"]').remove();
			return win.querySelector(".team-view").textContent;
		};
		expect(rest(pie)).toBe(rest(pie - 1));
		drawStage(win, team, at(pie), null);
		expect(win.querySelectorAll(".team-pie-slice")).toHaveLength(4);
		expect(win.querySelector('[data-p="budget"] .hel-meter')).toBeNull();
		expect(at(team.steps.length - 1).stage.zoom).toBeNull();
	});
});

describe("motion", () => {
	it("places an element by its layout, points inside it and rests when there is nothing to point at", () => {
		const fake = (x, y, w, h, parent) => ({ offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h, offsetParent: parent });
		const root = { ...fake(0, 0, 1000, 600, null), querySelector: (q) => (q.includes('"go"') ? child : null), querySelectorAll: () => [] };
		const box = fake(100, 50, 400, 300, root);
		const child = fake(20, 10, 100, 40, box);
		expect(placeOf(child, root)).toEqual({ x: 120, y: 60, w: 100, h: 40 });
		expect(pointAt(root, "go")).toEqual({ x: 180, y: 84 });
		expect(pointAt(root, "rest")).toEqual({ x: 560, y: 540 });
		expect(measure(root).size).toBe(0);
	});

	it("keeps the camera inside the window", () => {
		const corner = { offsetLeft: 950, offsetTop: 560, offsetWidth: 40, offsetHeight: 30, offsetParent: null };
		const root = { offsetWidth: 1000, offsetHeight: 600, querySelector: () => corner };
		corner.offsetParent = root;
		expect(cameraOn(root, "corner", 1.5)).toBe("translate(-500.0px, -300.0px) scale(1.5)");
		expect(cameraOn(root, "corner", 1)).toBe("none");
		expect(cameraOn(root, null, 2)).toBe("none");
	});
});

describe("the team video's sound", () => {
	it("plays the sound each step names, ticks while a line is typed, and ends on the chime", () => {
		const steps = team.steps.map((_, i) => i);
		const cues = cuesFor(team, { steps, end: steps.length });
		const named = team.steps.filter((s) => s.sound).length;
		expect(cues.filter((c) => ["click", "pop", "done"].includes(c.type))).toHaveLength(named);
		expect(cues.some((c) => c.type === "tick")).toBe(true);
		expect(cues.at(-1).type).toBe("chime");
	});
});
