// The sound of the intro video: music, typing, clicks and chimes, all made here from arithmetic. Nothing is sampled or
// downloaded, so there is no licence to clear. The times come from scenes.js, so the sound follows the picture.
import { DURATION, POINTER, SCENES, WINDOWS } from "./scenes.js";

export const RATE = 48000;
/** 100 beats a minute: a bar is 2.4 s, so the 48 seconds are 20 whole bars. */
const BEAT = 0.6;
const BAR = 4 * BEAT;

/** Every key press, click and chime, with its time in seconds. */
export function cues() {
	const found = [];
	for (const spec of Object.values(WINDOWS)) {
		for (const { id, at, for: seconds } of spec.typed ?? []) {
			const item = spec.steps.flatMap((step) => step.add ?? []).find((one) => one.id === id);
			const letters = [...item.text];
			// At most 14 presses a second: more than that is a buzz, not typing.
			const gap = Math.max(1, Math.ceil(letters.length / seconds / 14));
			letters.forEach((letter, n) => n % gap === 0 && found.push({ kind: letter === " " ? "space" : "key", at: at + (n / letters.length) * seconds }));
		}
		for (const step of spec.steps) {
			const icons = [...(step.add ?? []), ...Object.values(step.set ?? {})].map((item) => item.chip?.icon ?? item.icon);
			if (step.at > SCENES[1].start && icons.includes("circle-help")) found.push({ kind: "ask", at: step.at });
			else if (icons.includes("circle-check") || (step.set && icons.includes("git-merge"))) found.push({ kind: "done", at: step.at });
		}
	}
	for (const { moves } of POINTER) for (const move of moves) if (move.click) found.push({ kind: "click", at: move.at });
	return found.sort((a, b) => a.at - b.at);
}

/** The same "random" numbers on every run, so a render can be repeated. */
function dice(seed) {
	let state = seed;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 2147483648 - 1;
	};
}

const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
const sine = (hz, t) => Math.sin(2 * Math.PI * hz * t);

/** Adds `seconds` of a sound to both channels; `pan` is -1 (left) to 1 (right). */
function put(mix, at, seconds, gain, pan, wave) {
	const from = Math.round(at * RATE);
	const left = gain * Math.sqrt((1 - pan) / 2);
	const right = gain * Math.sqrt((1 + pan) / 2);
	for (let n = 0; n < seconds * RATE && from + n < mix.left.length; n++) {
		const value = wave(n / RATE);
		mix.left[from + n] += value * left;
		mix.right[from + n] += value * right;
	}
}

const pluck = (mix, at, note, gain, pan) => put(mix, at, 1.2, gain, pan, (t) => Math.min(1, t / 0.004) * Math.exp(-t * 5) * (sine(pitch(note), t) + 0.35 * Math.exp(-t * 9) * sine(2 * pitch(note), t) + 0.12 * Math.exp(-t * 16) * sine(4 * pitch(note), t)));
const pad = (mix, at, note, seconds, gain, pan) => put(mix, at, seconds + 0.8, gain, pan, (t) => Math.min(1, t / 0.7) * Math.min(1, Math.max(0, (seconds + 0.8 - t) / 0.8)) * (sine(pitch(note) * 0.998, t) + sine(pitch(note) * 1.002, t) + 0.25 * sine(2 * pitch(note), t)) / 2);
const bass = (mix, at, note, seconds, gain) => put(mix, at, seconds, gain, 0, (t) => Math.min(1, t / 0.01) * Math.min(1, (seconds - t) / 0.05) * Math.exp(-t * 1.4) * (sine(pitch(note), t) + 0.3 * sine(2 * pitch(note), t)));
const kick = (mix, at, gain) => put(mix, at, 0.3, gain, 0, (t) => Math.exp(-t * 14) * Math.sin(2 * Math.PI * (48 * t + 3.2 * (1 - Math.exp(-t * 32)))));

function hush(mix, at, gain, random) {
	let last = 0;
	put(mix, at, 0.05, gain, 0.25, (t) => {
		const noise = random();
		const bright = noise - last;
		last = noise;
		return bright * Math.exp(-t * 90);
	});
}

/** C, G, A minor, F: [bass, ...chord]. */
const CHORDS = [[36, 60, 64, 67, 71], [43, 59, 62, 67, 74], [45, 60, 64, 69, 72], [41, 57, 60, 65, 72]];
const RUN = [1, 3, 2, 4, 3, 2, 4, 3];

function music(mix) {
	const random = dice(7);
	const bars = Math.round(DURATION / BAR);
	const inScene = (id, t) => { const scene = SCENES.find((one) => one.id === id); return t >= scene.start - 0.6 && t < scene.end - 0.6; };
	for (let bar = 0; bar < bars; bar++) {
		const at = bar * BAR;
		const last = bar >= bars - 2;
		const chord = last ? CHORDS[0] : CHORDS[bar % 4];
		// The two-window scene is the thin one: no beat until the session starts.
		const thin = inScene("problem", at);
		if (last && bar === bars - 1) continue;
		const seconds = last ? BAR * 1.6 : BAR;
		chord.slice(1).forEach((note, n) => pad(mix, at, note, seconds, 0.05, n % 2 ? 0.5 : -0.5));
		bass(mix, at, chord[0], last ? BAR * 1.5 : BEAT * 2.4, thin ? 0.08 : 0.17);
		if (last) { chord.slice(1).forEach((note, n) => pluck(mix, at + n * 0.09, note + 12, 0.1, n / 2 - 0.75)); continue; }
		for (let n = 0; n < 8; n++) if (!thin || n % 4 === 0) pluck(mix, at + (n * BEAT) / 2, chord[RUN[n]] + 12, n % 4 ? 0.055 : 0.08, n % 2 ? 0.45 : -0.45);
		if (thin || bar < 2) continue;
		bass(mix, at + BEAT * 2.5, chord[0], BEAT * 1.3, 0.13);
		for (let n = 0; n < 4; n++) {
			if (n % 2 === 0) kick(mix, at + n * BEAT, 0.3);
			hush(mix, at + (n + 0.5) * BEAT, 0.05, random);
		}
	}
}

/** A key is a short thud with a tick on top; no two are quite the same. */
function key(mix, at, random, { low = 1, gain = 0.3 } = {}) {
	const tone = (190 + 45 * random()) * low;
	const loud = gain * (0.85 + 0.15 * random());
	let soft = 0;
	put(mix, at, 0.07, loud, 0.2 * random(), (t) => {
		soft += 0.45 * (random() - soft);
		return Math.exp(-t * 130) * soft * 1.3 + Math.exp(-t * 75) * 0.45 * sine(tone, t);
	});
}

function effects(mix) {
	const random = dice(23);
	for (const { kind, at } of cues()) {
		if (kind === "key") key(mix, at, random);
		if (kind === "space") key(mix, at, random, { low: 0.7, gain: 0.36 });
		if (kind === "click") { key(mix, at, random, { low: 2.2, gain: 0.5 }); key(mix, at + 0.085, random, { low: 2.8, gain: 0.3 }); }
		if (kind === "ask") [76, 79].forEach((note, n) => pluck(mix, at + n * 0.13, note, 0.2, 0));
		if (kind === "done") [79, 84, 88].forEach((note, n) => pluck(mix, at + n * 0.08, note, 0.17, 0));
	}
}

/** The whole soundtrack as two channels of samples between -1 and 1. */
export function soundtrack() {
	const mix = { left: new Float32Array(DURATION * RATE), right: new Float32Array(DURATION * RATE) };
	music(mix);
	effects(mix);
	const fade = 1.2 * RATE;
	for (const channel of [mix.left, mix.right]) {
		for (let n = 0; n < channel.length; n++) channel[n] = Math.tanh(channel[n]) * Math.min(1, (channel.length - n) / fade);
	}
	return mix;
}

/** The soundtrack as a 16-bit WAV file. */
export function wav({ left, right } = soundtrack()) {
	const data = Buffer.alloc(44 + left.length * 4);
	data.write("RIFF", 0); data.writeUInt32LE(data.length - 8, 4); data.write("WAVEfmt ", 8);
	data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
	data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34);
	data.write("data", 36); data.writeUInt32LE(left.length * 4, 40);
	for (let n = 0; n < left.length; n++) {
		data.writeInt16LE(Math.round(left[n] * 32767), 44 + n * 4);
		data.writeInt16LE(Math.round(right[n] * 32767), 46 + n * 4);
	}
	return data;
}
