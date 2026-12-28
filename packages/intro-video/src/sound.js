// The sound of the intro video: a recorded track, a recorded keyboard and a recorded mouse (sound/, all CC0; the README
// says who made them). The times come from scenes.js, so every key and click is heard when it is seen.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BPM, DURATION, POINTER, SCHEME_MENU, SWITCHES, WINDOWS } from "./scenes.js";

export const RATE = 48000;
const file = (name) => fileURLToPath(new URL(`../sound/${name}`, import.meta.url));
/** Where single presses start in keys.mp3 and clicks.mp3, in seconds. */
const PRESSES = [0.96, 1.65, 2, 2.53, 3.06, 3.63, 3.99, 4.34, 4.65, 4.97, 5.49, 6.85, 7.19, 8.1];
const CLICKS = [0.11, 1.64, 3.2];
/** Typing sits under the music: heard, never in front of it. */
const GAIN = { music: 0.8, key: 0.4, click: 0.75 };

/** The track is shorter than the video: past its end it repeats from 8 bars earlier, which keeps the beat. */
const LOOP = Math.round(((8 * 4 * 60) / BPM) * RATE);
export const looped = (side, n) => {
	let at = n;
	while (at >= side.length && at >= LOOP) at -= LOOP;
	return side[at] ?? 0;
};

/** What the site's video gives the sound. Another video (src/videos/) gives the same: its windows, pointer, other clicks and length. */
const INTRO = { WINDOWS, POINTER, CLICKS: [SCHEME_MENU.from, SCHEME_MENU.picked, ...SWITCHES], DURATION };

/** Every key press and click of a video, with its time in seconds. */
export function cues(video = INTRO) {
	const found = [];
	for (const spec of Object.values(video.WINDOWS)) {
		// A `quiet` text is written by an app, not typed: no keys.
		for (const { at, for: seconds, quiet } of spec.typed ?? []) {
			if (quiet) continue;
			// About nine presses a second, as a quick typist does, a little uneven.
			const count = Math.round(seconds * 9);
			for (let n = 0; n < count; n++) found.push({ kind: "key", at: at + ((n + 0.25 * Math.abs(Math.sin(n * 2.4))) / count) * seconds });
		}
	}
	for (const { moves } of video.POINTER) for (const move of moves) if (move.click) found.push({ kind: "click", at: move.at });
	for (const at of video.CLICKS ?? []) found.push({ kind: "click", at });
	return found.sort((a, b) => a.at - b.at);
}

/** A sound file as [left, right] samples. */
function load(path) {
	const raw = execFileSync("ffmpeg", ["-loglevel", "error", "-i", path, "-ac", "2", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1 << 29 });
	const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
	return [0, 1].map((side) => all.filter((_, n) => n % 2 === side));
}

/** The whole soundtrack of a video as two channels. `music` is another track to try. */
export function soundtrack(music = file("music.mp3"), video = INTRO) {
	const track = load(music);
	const sounds = { key: load(file("keys.mp3")), click: load(file("clicks.mp3")) };
	const mix = track.map((side) => Float32Array.from({ length: video.DURATION * RATE }, (_, n) => looped(side, n) * GAIN.music));
	const loudest = Object.fromEntries(Object.entries(sounds).map(([kind, sides]) => [kind, sides[0].reduce((most, v) => Math.max(most, Math.abs(v)), 0)]));
	cues(video).forEach(({ kind, at }, n) => {
		const starts = kind === "key" ? PRESSES : CLICKS;
		const from = Math.round(starts[(n * 5) % starts.length] * RATE);
		const length = Math.round(0.17 * RATE);
		const gain = (GAIN[kind] / loudest[kind]) * (0.8 + 0.2 * Math.abs(Math.sin(n * 1.7)));
		mix.forEach((side, s) => {
			for (let i = 0; i < length; i++) {
				const to = Math.round(at * RATE) + i;
				const edge = Math.min(1, i / 48, (length - i) / 1400);
				if (to < side.length) side[to] += (sounds[kind][s][from + i] ?? 0) * gain * edge;
			}
		});
	});
	return mix;
}

/** The soundtrack as raw 32-bit samples, for FFmpeg (`-f f32le -ar 48000 -ac 2`). */
export function samples(music, video) {
	const [left, right] = soundtrack(music, video);
	const both = new Float32Array(left.length * 2);
	for (let n = 0; n < left.length; n++) { both[n * 2] = left[n]; both[n * 2 + 1] = right[n]; }
	return Buffer.from(both.buffer);
}
