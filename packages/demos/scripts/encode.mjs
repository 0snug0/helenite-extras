// The one encode step of the committed demo videos, shared by record.mjs and scripts/demo-reactive: any FFmpeg input
// (a video, or a numbered run of frames) to an H.264 `yuv420p` MP4 that starts playing before it has all arrived, at
// most 5 MB. Needs `ffmpeg` on the PATH.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { dirname } from "node:path";

export const MAX_BYTES = 5_000_000;

/**
 * FFmpeg's arguments. `inputArgs` go before the input, e.g. `["-framerate", "30"]` for frames. `audio` is a sound file
 * to add as an AAC track (without one the video is silent), and `seconds` cuts the result to that length.
 */
export const encodeArgs = (input, output, { inputArgs = [], audio, seconds } = {}) => [
	"-y", "-loglevel", "error", ...inputArgs, "-i", input,
	...(audio ? ["-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "128k"] : ["-an"]),
	...(seconds ? ["-t", seconds.toFixed(3)] : []),
	"-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-preset", "veryslow", "-crf", "18",
	"-pix_fmt", "yuv420p", "-movflags", "+faststart", output,
];

/** Writes `output` and returns its size in bytes. Throws, leaving no file, when it is over 5 MB. */
export function encode(input, output, opts) {
	mkdirSync(dirname(output), { recursive: true });
	try {
		execFileSync("ffmpeg", encodeArgs(input, output, opts), { stdio: ["ignore", "ignore", "pipe"] });
	} catch (e) {
		if (e.code === "ENOENT") throw new Error("ffmpeg is not installed (brew install ffmpeg)");
		throw new Error(`ffmpeg failed: ${String(e.stderr ?? e.message).trim()}`);
	}
	const { size } = statSync(output);
	if (size > MAX_BYTES) {
		rmSync(output);
		throw new Error(`${output} came out ${(size / 1e6).toFixed(1)} MB, over ${MAX_BYTES / 1e6} MB`);
	}
	return size;
}
