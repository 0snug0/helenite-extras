// The player on its own, with fake timers: step order, the loop, pause and play, holds, and a player that stops at the end.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STEP_MS, createPlayer } from "../src/player.js";

const steps = [{ ms: 100 }, { ms: 200 }, { ms: 300 }];

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("createPlayer", () => {
	it("shows the steps in order, each for its own time", () => {
		const seen = [];
		const player = createPlayer({ steps, onChange: (s) => seen.push(s.index) });
		expect(player.index).toBe(0);
		vi.advanceTimersByTime(99);
		expect(player.index).toBe(0);
		vi.advanceTimersByTime(1);
		expect(player.index).toBe(1);
		vi.advanceTimersByTime(199);
		expect(player.index).toBe(1);
		vi.advanceTimersByTime(1);
		expect(player.index).toBe(2);
		expect(seen).toEqual([1, 2]);
	});

	it("starts again after the last step, and keeps going", () => {
		const seen = [];
		const player = createPlayer({ steps, onChange: (s) => seen.push(s.index) });
		vi.advanceTimersByTime(600);
		expect(player.index).toBe(0);
		expect(player.playing).toBe(true);
		vi.advanceTimersByTime(600);
		expect(seen).toEqual([1, 2, 0, 1, 2, 0]);
	});

	it("stops on the last step when it does not loop, and plays again from the start", () => {
		const onEnd = vi.fn();
		const player = createPlayer({ steps, loop: false, onEnd });
		vi.advanceTimersByTime(299);
		expect(onEnd).not.toHaveBeenCalled();
		vi.advanceTimersByTime(301);
		expect(onEnd).toHaveBeenCalledTimes(1);
		expect(player).toMatchObject({ index: 2, paused: true, playing: false });
		vi.advanceTimersByTime(5000);
		expect(player.index).toBe(2);
		player.play();
		expect(player).toMatchObject({ index: 0, playing: true });
	});

	it("pauses where it is and plays on from there", () => {
		const player = createPlayer({ steps });
		vi.advanceTimersByTime(100);
		player.pause();
		expect(player).toMatchObject({ index: 1, paused: true, playing: false });
		vi.advanceTimersByTime(5000);
		expect(player.index).toBe(1);
		player.toggle();
		expect(player.playing).toBe(true);
		vi.advanceTimersByTime(200);
		expect(player.index).toBe(2);
		player.toggle();
		expect(player.paused).toBe(true);
	});

	it("can start paused, on any step", () => {
		const player = createPlayer({ steps, paused: true, index: 2 });
		vi.advanceTimersByTime(5000);
		expect(player).toMatchObject({ index: 2, paused: true, playing: false });
	});

	it("is held while off screen or hidden, without touching the button's state", () => {
		const states = [];
		const player = createPlayer({ steps, onChange: (s) => states.push(s) });
		player.hold("offscreen", true);
		player.hold("hidden", true);
		expect(player).toMatchObject({ paused: false, playing: false });
		vi.advanceTimersByTime(5000);
		expect(player.index).toBe(0);
		player.hold("offscreen", false);
		expect(player.playing).toBe(false); // still hidden
		player.hold("hidden", false);
		expect(player.playing).toBe(true);
		vi.advanceTimersByTime(100);
		expect(player.index).toBe(1);
		expect(states.map((s) => s.playing)).toEqual([false, true, true]);
	});

	it("stays paused by the reader when a hold ends", () => {
		const player = createPlayer({ steps });
		player.pause();
		player.hold("offscreen", true);
		player.hold("offscreen", false);
		vi.advanceTimersByTime(5000);
		expect(player).toMatchObject({ index: 0, paused: true, playing: false });
	});

	it("seeks inside the list and says nothing when nothing changed", () => {
		const onChange = vi.fn();
		const player = createPlayer({ steps, paused: true, onChange });
		player.seek(99);
		expect(player.index).toBe(2);
		player.seek(-4);
		expect(player.index).toBe(0);
		player.pause();
		expect(onChange).toHaveBeenCalledTimes(2);
	});

	it("gives a step without a time the default, and does nothing once destroyed", () => {
		const onChange = vi.fn();
		const player = createPlayer({ steps: [{}, {}], onChange });
		vi.advanceTimersByTime(STEP_MS);
		expect(player.index).toBe(1);
		player.destroy();
		vi.advanceTimersByTime(STEP_MS * 4);
		player.play();
		player.seek(0);
		expect(player.index).toBe(1);
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it("has nothing to play without steps", () => {
		const player = createPlayer({ steps: [] });
		expect(player).toMatchObject({ index: 0, playing: false });
		vi.advanceTimersByTime(5000);
		expect(player.index).toBe(0);
	});
});
