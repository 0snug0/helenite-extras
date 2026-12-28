#!/usr/bin/env node
// Renders a video and its poster. Run by hand when a video changes, never in CI:
//
//   pnpm --filter @helenite/intro-video render              the site's video, to docs/brand/intro/: renders, and checks the file
//   pnpm --filter @helenite/intro-video render -- --poster  only the poster
//   pnpm --filter @helenite/intro-video render -- button    another video by name (button, sorter or desk), to
//                                                           docs/brand/demos/agents-<name>.mp4 and agents-<name>-poster.png
//
// It needs Node 22.19 or newer, FFmpeg and the network the first time (npx fetches HyperFrames, which fetches a headless
// Chrome). HyperFrames runs on this computer only: no account, no upload, and its usage reporting is off.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as intro from "../src/scenes.js";
import { samples } from "../src/sound.js";
import { VIDEOS } from "../src/videos/index.js";
import { NAMES, writePage } from "./build.mjs";

const HYPERFRAMES = "hyperframes@0.10.60";
const MB = 1024 * 1024;
const LIMITS = { video: 5 * MB, poster: 200 * 1024 };
const { FPS, SIZE } = intro;
const fail = (message) => { console.error(`render: ${message}`); process.exit(1); };
const run = (command, args, options = {}) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "inherit", "inherit"], ...options });
const hyperframes = (...args) => run("npx", ["-y", HYPERFRAMES, ...args], { env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", DO_NOT_TRACK: "1" } });
const small = (file, limit) => { if (statSync(file).size > limit) fail(`${relative(process.cwd(), file)} is ${statSync(file).size} bytes, over ${limit}`); };

// The video to render: the first word that is not a flag, and the site's when there is none.
const name = process.argv.slice(2).find((arg) => !arg.startsWith("-")) ?? "intro";
if (!NAMES.includes(name)) fail(`no video named ${name}; there are ${NAMES.join(", ")}`);
const other = VIDEOS[name];
const { DURATION, POSTER_AT } = other ?? intro;
const brand = resolve(dirname(fileURLToPath(import.meta.url)), "../../../docs/brand");
const target = join(brand, other ? "demos" : "intro");
const video = join(target, other ? `agents-${name}.mp4` : "helenite-intro.mp4");
const poster = join(target, other ? `agents-${name}-poster.png` : "poster.png");

async function drawPoster() {
	const folder = dirname(await writePage({ poster: true, name }));
	const shots = mkdtempSync(join(tmpdir(), "helenite-intro-"));
	try {
		hyperframes("snapshot", folder, "--at", String(POSTER_AT), "--no-end", "-o", shots);
		const shot = readdirSync(shots).find((name) => name.endsWith(".png"));
		if (!shot) fail("HyperFrames took no picture for the poster");
		// Flat colours: a palette keeps it sharp and small.
		run("ffmpeg", ["-loglevel", "error", "-y", "-i", join(shots, shot), "-vf", "split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none", "-frames:v", "1", poster]);
	} finally {
		rmSync(shots, { recursive: true, force: true });
	}
	small(poster, LIMITS.poster);
	console.log(`wrote ${relative(process.cwd(), poster)}`);
}

async function renderVideo() {
	const folder = dirname(await writePage({ name }));
	const work = mkdtempSync(join(tmpdir(), "helenite-intro-"));
	try {
		const silent = join(work, "silent.mp4");
		const sound = join(work, "sound.f32");
		writeFileSync(sound, samples(undefined, other));
		hyperframes("render", folder, "--fps", String(FPS), "--crf", "21", "--sdr", "-o", silent);
		// -16 LUFS is the usual loudness for video on the web.
		run("ffmpeg", ["-loglevel", "error", "-y", "-i", silent, "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", sound, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", `loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${DURATION - 2.5}:d=2.5`, "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-t", String(DURATION), "-movflags", "+faststart", video]);
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
	const { streams, format } = JSON.parse(run("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", video], { stdio: ["ignore", "pipe", "inherit"] }));
	const [picture, sound, ...rest] = streams;
	const got = `${picture.codec_name} ${picture.width}x${picture.height} ${picture.r_frame_rate} ${Number(format.duration).toFixed(2)}s, sound ${sound?.codec_name ?? "missing"}, ${rest.length} other streams`;
	const right = picture.codec_name === "h264" && picture.width === SIZE.width && picture.height === SIZE.height && picture.r_frame_rate === `${FPS}/1` && Math.abs(format.duration - DURATION) <= 0.5 && sound?.codec_name === "aac" && rest.length === 0;
	if (!right) fail(`the video is not as planned: ${got}`);
	small(video, LIMITS.video);
	console.log(`wrote ${relative(process.cwd(), video)}: ${got}, ${(statSync(video).size / MB).toFixed(2)} MB`);
}

mkdirSync(target, { recursive: true });
await drawPoster();
if (!process.argv.includes("--poster")) await renderVideo();
