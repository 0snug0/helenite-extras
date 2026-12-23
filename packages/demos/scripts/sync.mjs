// Lines a filmed demo up with its sound. The page shows one flat marker colour just before the title card, so the
// video is cut where the marker ends, and the page's own times (from the title card's start) then hold in the video.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encode } from "./encode.mjs";
import { cuesFor, writeWav } from "./sound.mjs";

const FPS = 25;
export const END_CARD_S = 2.5;

/** The page's marker is magenta: no frame of a demo or a card averages to it. */
const isMarker = (rgb, i) => rgb[i] > 180 && rgb[i + 1] < 90 && rgb[i + 2] > 180;

/** `rgb` holds one pixel per frame. The index of the first frame after the marker, or -1. */
export function afterMarker(rgb) {
	let seen = false;
	for (let i = 0; i + 2 < rgb.length; i += 3) {
		if (isMarker(rgb, i)) seen = true;
		else if (seen) return i / 3;
	}
	return -1;
}

function startOf(video) {
	// Each frame scaled to one pixel: its average colour.
	const rgb = execFileSync("ffmpeg", ["-loglevel", "error", "-i", video, "-vf", `fps=${FPS},scale=1:1`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], { maxBuffer: 1 << 24 });
	const frame = afterMarker(rgb);
	if (frame < 0) throw new Error(`${video} has no marker frame to cut at`);
	return frame / FPS;
}

/** Throws unless `file` is 1280x720 H.264 with AAC sound. */
function check(file) {
	const { streams } = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height", "-of", "json", file], { encoding: "utf8" }));
	const video = streams.find((s) => s.codec_name === "h264");
	if (video?.width !== 1280 || video?.height !== 720 || !streams.some((s) => s.codec_name === "aac")) {
		throw new Error(`${file} is not 1280x720 H.264 with AAC: ${JSON.stringify(streams)}`);
	}
}

/**
 * Writes `mp4` from the filmed `video`: title card, demo and end card with their sound. `times` is what the page noted,
 * in ms from the title card's start: `{ steps: [ms, …], end }`. Returns the size in bytes.
 */
export function publish(video, mp4, demo, times) {
	const at = { steps: times.steps.map((ms) => ms / 1000), end: times.end / 1000 };
	const seconds = at.end + END_CARD_S;
	const dir = mkdtempSync(join(tmpdir(), "helenite-demos-sound-"));
	try {
		const audio = join(dir, "sound.wav");
		writeWav(audio, seconds, cuesFor(demo, at));
		const size = encode(video, mp4, { inputArgs: ["-ss", startOf(video).toFixed(3)], audio, seconds, ...(demo.stage ? { crf: 24 } : {}) });
		check(mp4);
		return size;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
