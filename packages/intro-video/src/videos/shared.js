// What the three "agents in your apps" videos share: the music's beat, their length, and the parts of Helenite that
// more than one of them shows. Each video is one data file beside this one, played by src/play.js.
import { BPM } from "../scenes.js";

/** Seconds at a beat, and at a bar (four beats). Every scene starts on a bar. */
export const beat = (n) => (n * 60) / BPM;
export const bar = (n) => beat(n * 4);
/** One run of the music: 16 bars, rounded up to a whole second. */
export const DURATION = 41;
export const AGENT = { author: "Agent", icon: "bot" };

/** The scenes of a video: `[id, from bar, lines]` each, the last one the logo. A scene ends where the next starts. */
export const scenes = (list) => list.map(([id, from, lines], n) => ({
	id, start: bar(from), end: n + 1 < list.length ? bar(list[n + 1][1]) : DURATION, lines,
	...(n === 0 ? { big: true } : {}), ...(n + 1 === list.length ? { logo: true } : {}),
}));

/** Window sizes on the 1920 by 1080 stage, and how much their content is enlarged. Two `half` windows fit side by side. */
export const HALF = { width: 850, height: 800, zoom: 2.4 };
export const WIDE = { width: 1240, height: 800, zoom: 2.4 };
export const DIALOG = { width: 900, height: 660, zoom: 2.4 };

/** Helenite's answer card for a question with options, and the moments it is picked and sent. */
export const question = (id, text, options, more = {}) => ({ id, kind: "ask", text, options, ...more });
