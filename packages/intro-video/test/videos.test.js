// The "agents in your apps" videos (src/videos/) hold together, as test/scenes.test.js checks the site's: the scenes
// fill one run of the music and start on its bars, the words are the planned ones, every step, typed text and pointer
// move is in its window's time, and what the pointer presses is drawn at that moment.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { frameAt } from "@helenite/demos/frame";
import { BPM } from "../src/scenes.js";
import { cues } from "../src/sound.js";
import { VIDEOS } from "../src/videos/index.js";

vi.mock("../../../docs/brand/helenite-logo-dark.svg", () => ({ default: "<svg></svg>" }));
vi.mock("../src/videos/treasure.svg", () => ({ default: "<svg></svg>" }));

const WORDS = {
	button: ["Put an agent behind a button", "Press once. The words are written.", "Or a picture, made for the page.", "Bigger job? Its questions come to you.", "The answer lands where you need it.", ""],
	sorter: ["Drop it in. It gets done.", "Ask for a helper. You approve it.", "A new file wakes it up.", "It only asks when it is not sure.", "Your app is up to date. You did not open it.", ""],
	desk: ["Make Helenite work your way", "Ask for a tool of your own.", "Every question, in one place you designed.", "Answer, and keep writing.", "They get on with it.", ""],
};
/** Every text a video shows, wherever it is in its data. */
const texts = (value) => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(texts) : []);
const stageOf = (video, name, at) => video.STAGE.find((one) => one.window === name && one.in <= at && at < one.out);

describe.each(Object.entries(VIDEOS))("the %s video", (name, video) => {
	it("has six scenes, one after the other, over one run of the music", () => {
		video.SCENES.forEach((scene, n) => expect(scene.start).toBe(n ? video.SCENES[n - 1].end : 0));
		expect(video.SCENES).toHaveLength(6);
		expect(video.SCENES.at(-1).end).toBe(video.DURATION);
		expect(video.DURATION).toBe(41);
		expect(video.SCENES.at(-1).logo).toBe(true);
	});

	it("starts every scene on a bar of the music", () => {
		for (const { start } of video.SCENES) expect((start * BPM) / 60 / 4).toBeCloseTo(Math.round((start * BPM) / 60 / 4), 6);
	});

	it("says what was planned, in two short lines at most", () => {
		expect(video.SCENES.map((s) => s.lines.join(" "))).toEqual(WORDS[name]);
		for (const scene of video.SCENES) {
			expect(scene.lines.length, scene.id).toBeLessThanOrEqual(2);
			for (const line of scene.lines) expect(line.length, line).toBeLessThanOrEqual(44);
		}
	});

	it("uses plain words: no file names, branches or pull requests", () => {
		for (const text of texts({ scenes: video.SCENES.map((s) => s.lines), windows: video.WINDOWS })) expect(text).not.toMatch(/\.(md|js|json|png)\b|\bbranch|pull request|\bmerge|\bPR\b|\bvault\b/i);
	});

	it("steps each window forward while it is on the stage, and types only text that is on screen", () => {
		for (const [window, spec] of Object.entries(video.WINDOWS)) {
			const times = spec.steps.map((step) => step.at);
			expect(times, window).toEqual([...times].sort((a, b) => a - b));
			const shown = video.STAGE.filter((one) => one.window === window);
			expect(shown.length, window).toBeGreaterThan(0);
			expect(times[0], window).toBeLessThanOrEqual(shown[0].in);
			for (const at of times) expect(at < shown.at(-1).out, window).toBe(true);
			for (const { id, at, for: seconds } of spec.typed ?? []) {
				const step = spec.steps.findLastIndex((one) => one.at <= at);
				expect(frameAt(spec, step).items.map((item) => item.id), window).toContain(id);
				expect(at + seconds, window).toBeLessThanOrEqual(spec.steps[step + 1]?.at ?? video.DURATION);
			}
		}
	});

	it("brings every window in and out within the video, and never holds one still for long", () => {
		for (const { window, in: from, out, moves = [] } of video.STAGE) {
			expect(video.WINDOWS[window], window).toBeDefined();
			expect(from < out && out <= video.DURATION, window).toBe(true);
			for (const { at } of moves) expect(at > from && at < out, window).toBe(true);
		}
		// Something changes at least every six seconds between the title and the logo: a step, a move, a press or a scene.
		const pointer = video.POINTER.flatMap((one) => one.moves.map((move) => move.at));
		const typing = Object.values(video.WINDOWS).flatMap((spec) => (spec.typed ?? []).flatMap((one) => [one.at, one.at + one.for]));
		const events = [...video.SCENES.map((s) => s.start), ...Object.values(video.WINDOWS).flatMap((spec) => spec.steps.map((s) => s.at)), ...video.STAGE.flatMap((one) => [one.in, one.out, ...(one.moves ?? []).map((m) => m.at)]), ...pointer, ...typing]
			.filter((at) => at >= video.SCENES[1].start && at <= video.SCENES.at(-1).start).sort((a, b) => a - b);
		events.slice(1).forEach((at, n) => expect(at - events[n], `after ${events[n].toFixed(1)}s`).toBeLessThan(6));
	});

	it("moves the pointer over a window that is on the stage, and takes the poster from a scene with windows", () => {
		for (const { window, from, moves, until } of video.POINTER) {
			const shown = stageOf(video, window, from);
			expect(shown, `${window} at ${from}`).toBeDefined();
			expect(until).toBeLessThanOrEqual(shown.out);
			for (const { at } of moves) expect(at > from && at < until).toBe(true);
		}
		expect(video.POSTER_AT > video.SCENES[1].start && video.POSTER_AT < video.SCENES.at(-1).start).toBe(true);
	});

	it("types while text is typed, and clicks when the pointer clicks", () => {
		const typed = Object.values(video.WINDOWS).flatMap((spec) => spec.typed ?? []).filter((one) => !one.quiet);
		const keys = cues(video).filter((cue) => cue.kind === "key");
		for (const { at } of keys) expect(typed.some((one) => at >= one.at && at <= one.at + one.for)).toBe(true);
		for (const one of typed) expect(keys.some(({ at }) => at >= one.at && at <= one.at + one.for)).toBe(true);
		const clicks = video.POINTER.flatMap(({ moves }) => moves.filter((move) => move.click).map((move) => move.at)).sort((a, b) => a - b);
		expect(cues(video).filter((cue) => cue.kind === "click").map((cue) => cue.at)).toEqual(clicks);
	});

	describe("drawn", () => {
		let drawn;
		let partAt;
		beforeAll(async () => {
			const { drawStage } = await import("../src/draw.js");
			({ partAt } = await import("../src/play.js"));
			drawn = drawStage(document.body.appendChild(document.createElement("div")), video);
		});

		it("draws every step of every window with something in it", () => {
			for (const [window, { layers }] of Object.entries(drawn.windows)) for (const layer of layers) expect(layer.body.textContent.trim().length, `${window} at ${layer.at}`).toBeGreaterThan(0);
		});

		it("shows what the pointer presses at the moment it presses it", () => {
			for (const { window, moves } of video.POINTER) for (const { at, to } of moves) expect(partAt(drawn.windows[window], to, at), `${window} ${to.join(" ")}`).toBeTruthy();
		});

		it("draws the answer card as Helenite does: the question, its options and Submit", () => {
			const cards = Object.values(drawn.windows).flatMap(({ layers }) => layers.flatMap((layer) => [...layer.body.querySelectorAll(".hel-card")])).filter((card) => card.textContent.includes("Claude has a question"));
			expect(cards.length).toBeGreaterThan(0);
			for (const card of cards) {
				expect(card.querySelectorAll('[role="option"]').length).toBeGreaterThanOrEqual(2);
				expect(card.querySelector('[data-action="submit"]').textContent).toBe("Submit");
			}
		});
	});
});

describe("the sorter video", () => {
	const { sorter } = VIDEOS;
	it("sets the proposal to start by itself before it is approved, and drops the bills in together", () => {
		const each = sorter.WINDOWS.agents.steps.map((_, n) => frameAt(sorter.WINDOWS.agents, n).items.find((item) => item.kind === "proposal")?.each);
		expect(each).toEqual(["ask", "auto", undefined]);
		const files = sorter.WINDOWS.folder.steps.map((_, n) => frameAt(sorter.WINDOWS.folder, n).items[0].rows.length);
		expect(files).toEqual([1, 4]);
		// One run does them all: Helenite drops a file trigger while a session of the agent runs.
		expect(sorter.WINDOWS.runs.steps.every((_, n) => frameAt(sorter.WINDOWS.runs, n).items.find((item) => item.id === "runs").rows.length === 1)).toBe(true);
	});
});
