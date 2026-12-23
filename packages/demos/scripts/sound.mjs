// The demo videos' sound, made from numbers: no sound files, and the same bytes on every run. A slow four-chord pad,
// key ticks while a line is typed, a soft pop when something appears, a click and a two-note "done" where a step
// names them, and a chime when the end card's glint peaks.
import { writeFileSync } from "node:fs";
import { frameAt } from "../src/frame.js";

export const RATE = 48_000;
/** From the end card's start to the glint's peak (page.css: the glint starts at 0.9 s and lasts 0.7 s). */
export const CHIME_AFTER_END = 1.25;

/**
 * What sounds when, in seconds from the video's start. `steps[i]` is when the demo showed step `i`, and `end` when the
 * end card came in.
 */
export function cuesFor(demo, { steps, end }) {
	const cues = [];
	steps.forEach((at, i) => {
		if (frameAt(demo, i).items.some((item) => item.typing)) cues.push({ type: "tick", at, until: steps[i + 1] ?? end });
		// A step that names its sound ("click", "pop", "done") has that one; a demo that names none pops at what it adds.
		const named = demo.steps[i].sound;
		if (named) cues.push({ type: named, at });
		else if (!demo.stage && !frameAt(demo, i).items.some((item) => item.typing) && demo.steps[i].add?.length) cues.push({ type: "pop", at });
	});
	cues.push({ type: "chime", at: end + CHIME_AFTER_END });
	return cues;
}

/** A small seeded generator, so the ticks fall the same way every time. */
function seeded(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Adds `seconds` of `wave(t)` into `out` from `at`. */
function add(out, at, seconds, wave) {
	const from = Math.round(at * RATE);
	const count = Math.round(seconds * RATE);
	for (let i = 0; i < count && from + i < out.length; i++) if (from + i >= 0) out[from + i] += wave(i / RATE);
}

const sine = (hz, t) => Math.sin(2 * Math.PI * hz * t);

// Cmaj7, Am7, Fmaj7, G6.
const CHORDS = [[130.81, 196, 246.94, 329.63], [110, 164.81, 196, 261.63], [87.31, 130.81, 164.81, 220], [98, 146.83, 196, 246.94]];
const CHORD_S = 4;
const CROSS_S = 1.2;

function pad(out, seconds) {
	for (let n = 0; n * CHORD_S < seconds; n++) {
		const length = CHORD_S + CROSS_S;
		for (const hz of CHORDS[n % CHORDS.length]) {
			add(out, n * CHORD_S, length, (t) => {
				const level = Math.min(1, t / CROSS_S, (length - t) / CROSS_S);
				return 0.022 * level * (sine(hz, t) + 0.3 * sine(hz * 2.003, t));
			});
		}
	}
	// In over half a second, out over the last second.
	for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, i / (0.5 * RATE), (out.length - i) / RATE);
}

const EFFECTS = {
	tick(out, { at, until }, random) {
		for (let t = at + 0.03; t < until - 0.03; t += 0.075 + random() * 0.06) {
			const level = 0.035 + random() * 0.025;
			add(out, t, 0.018, (s) => level * Math.exp(-s / 0.003) * (random() * 2 - 1));
		}
	},
	pop(out, { at }) {
		// The phase of a tone sliding up from 420 Hz to 840 Hz.
		add(out, at, 0.14, (t) => 0.14 * Math.min(1, t / 0.004) * Math.exp(-t / 0.035) * Math.sin(2 * Math.PI * (840 * t + 420 * 0.03 * (Math.exp(-t / 0.03) - 1))));
	},
	click(out, { at }, random) {
		// A short, dry tap: a burst of noise over a low knock.
		add(out, at, 0.03, (t) => 0.1 * Math.exp(-t / 0.004) * (random() * 2 - 1) + 0.09 * Math.exp(-t / 0.008) * sine(190, t));
	},
	done(out, { at }) {
		// Two soft notes going up: a task finished.
		for (const [hz, delay] of [[659.25, 0], [987.77, 0.07]]) add(out, at + delay, 0.5, (t) => 0.07 * Math.min(1, t / 0.004) * Math.exp(-t / 0.14) * sine(hz, t));
	},
	chime(out, { at }) {
		for (const [hz, level, delay] of [[1046.5, 0.11, 0], [1567.98, 0.08, 0.06], [2093, 0.05, 0.12]]) {
			add(out, at + delay, 1.2, (t) => level * Math.min(1, t / 0.005) * Math.exp(-t / 0.35) * sine(hz, t));
		}
	},
};

/** The track as 16-bit mono samples, `seconds` long. */
export function samples(seconds, cues) {
	const out = new Float64Array(Math.round(seconds * RATE));
	pad(out, seconds);
	const random = seeded(88);
	for (const cue of cues) EFFECTS[cue.type](out, cue, random);
	// An effect still ringing at the end is faded, not cut.
	for (let i = 0, n = Math.min(out.length, 0.1 * RATE); i < n; i++) out[out.length - 1 - i] *= i / n;
	return Int16Array.from(out, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767));
}

/** The bytes of a WAV file of `seconds` of sound. */
export function wav(seconds, cues) {
	const data = samples(seconds, cues);
	const head = Buffer.alloc(44);
	head.write("RIFF", 0);
	head.writeUInt32LE(36 + data.byteLength, 4);
	head.write("WAVEfmt ", 8);
	head.writeUInt32LE(16, 16);
	head.writeUInt16LE(1, 20);
	head.writeUInt16LE(1, 22);
	head.writeUInt32LE(RATE, 24);
	head.writeUInt32LE(RATE * 2, 28);
	head.writeUInt16LE(2, 32);
	head.writeUInt16LE(16, 34);
	head.write("data", 36);
	head.writeUInt32LE(data.byteLength, 40);
	return Buffer.concat([head, Buffer.from(data.buffer)]);
}

export const writeWav = (file, seconds, cues) => writeFileSync(file, wav(seconds, cues));
