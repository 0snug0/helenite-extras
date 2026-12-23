#!/usr/bin/env node
// Records each demo as a video, for sharing where a page cannot run them. Run by hand, never in CI:
//
//   pnpm --filter @helenite/demos record                    every demo, light and dark: out/<demo>-<light|dark>.webm
//   pnpm --filter @helenite/demos record -- --only agent    some of them (a comma-separated list)
//   pnpm --filter @helenite/demos record -- --publish       also as MP4 in docs/brand/demos/ (encode.mjs)
//
// A demo with a `title` is filmed with a title card and an end card (cards.jsx), and its MP4 gets sound (sync.mjs).
//   pnpm --filter @helenite/demos record -- --page          only write out/index.html, to look at the demos in a browser
//
// It bundles scripts/page.jsx into one page (out/index.html, with the design system's stylesheet inline), opens it in
// Playwright's Chromium at 1280 by 720 once per demo and colour scheme, films one pass over the steps, and then opens
// each video to see that it plays. out/ is not committed. The browser comes from `pnpm exec playwright install chromium`.
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { webStyles } from "../../create-helenite/assets.mjs";
import { DEMOS, DEMO_NAMES } from "../src/demos/index.js";
import { durationOf } from "../src/frame.js";
import { STEP_MS } from "../src/player.js";
import { encode } from "./encode.mjs";
import { publish } from "./sync.mjs";
import { VIDEOS, VIDEO_NAMES } from "./team/index.js";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(project, "out");
const published = resolve(project, "../../docs/brand/demos");
/** Every name that can be filmed: the page demos, and the videos that are only videos (always written to out/, with sound). */
const ALL = { ...DEMOS, ...VIDEOS };
const ALL_NAMES = [...DEMO_NAMES, ...VIDEO_NAMES];
const SIZE = { width: 1280, height: 720 };
const SCHEMES = ["light", "dark"];
/** Filmed after the last step, so a video does not end on the frame's first moment. */
const TAIL_MS = 400;

const fail = (message) => { console.error(`record: ${message}`); process.exit(1); };

function options(args) {
	const opts = { names: DEMO_NAMES, page: false, publish: false };
	for (let i = 0; i < args.length; i++) {
		if (args[i] === "--") continue;
		if (args[i] === "--page") opts.page = true;
		else if (args[i] === "--publish") opts.publish = true;
		else if (args[i] === "--only" && args[i + 1]) opts.names = args[++i].split(",").map((n) => n.trim()).filter(Boolean);
		else fail(`unknown or incomplete option ${args[i]}\nUsage: node scripts/record.mjs [--only ${ALL_NAMES.join(",")}] [--publish] [--page]`);
	}
	const unknown = opts.names.find((n) => !ALL_NAMES.includes(n));
	if (unknown) fail(`no demo named ${unknown}: there are ${ALL_NAMES.join(", ")}`);
	return opts;
}

/** The page as one file: the design system and base theme (light or dark by the system), the demos' styles and script. */
async function writePage() {
	const bundle = await build({
		entryPoints: [join(project, "scripts/page.jsx")], outdir: out, bundle: true, write: false, format: "esm", target: "es2022",
		jsx: "automatic", jsxImportSource: "preact", loader: { ".svg": "text" }, minify: true, logLevel: "warning",
	});
	const text = (ext) => bundle.outputFiles.filter((f) => f.path.endsWith(ext)).map((f) => f.text).join("\n");
	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Helenite demos</title>
<style>${webStyles()}</style>
<style>${text(".css")}</style>
</head>
<body>
<div id="stage"></div>
<script type="module">${text(".js").replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
	mkdirSync(out, { recursive: true });
	const file = join(out, "index.html");
	writeFileSync(file, html);
	return file;
}

async function launch() {
	const { chromium } = await import("playwright").catch(() => fail("playwright is not installed: run pnpm install"));
	try {
		return await chromium.launch();
	} catch (first) {
		// No Playwright browser on this machine: the installed Chrome records the same.
		try {
			return await chromium.launch({ channel: "chrome" });
		} catch {
			return fail(`no browser to record with. Run: pnpm --filter @helenite/demos exec playwright install chromium\n${first.message.split("\n")[0]}`);
		}
	}
}

/** Films one pass of a demo and saves it; returns the file, and the times a titled demo's page noted. */
async function record(browser, page, name, scheme) {
	const dir = mkdtempSync(join(tmpdir(), "helenite-demos-"));
	const context = await browser.newContext({ viewport: SIZE, colorScheme: scheme, reducedMotion: "no-preference", recordVideo: { dir, size: SIZE } });
	const file = join(out, `${name}-${scheme}.webm`);
	let times;
	try {
		const tab = await context.newPage();
		// A page that throws never says it is done: fail at once with what it threw, not after the wait runs out.
		const broke = new Promise((_, reject) => tab.on("pageerror", (e) => reject(new Error(`the page failed: ${e.message}`))));
		broke.catch(() => {});
		await tab.goto(`${pathToFileURL(page).href}?demo=${name}`);
		await Promise.race([broke, tab.waitForFunction(() => document.body.dataset.done === "true", null, { timeout: durationOf(ALL[name], STEP_MS) + 15_000 })]);
		await Promise.race([broke, tab.waitForTimeout(TAIL_MS)]);
		times = await tab.evaluate(() => window.demoTimes);
		const video = tab.video();
		await context.close();
		await video.saveAs(file);
	} finally {
		await context.close();
		rmSync(dir, { recursive: true, force: true });
	}
	return { file, times };
}

/** Opens a video in the browser and plays some of it: `{ seconds, width, height }`, or throws. */
async function play(browser, file) {
	const context = await browser.newContext();
	try {
		const tab = await context.newPage();
		await tab.goto(pathToFileURL(file).href);
		return await tab.evaluate(async () => {
			const video = document.querySelector("video");
			if (!video) throw new Error("the browser did not open it as a video");
			video.muted = true;
			await video.play();
			await new Promise((done, failed) => {
				const limit = setTimeout(() => failed(new Error("it did not play")), 10_000);
				video.addEventListener("timeupdate", () => { if (video.currentTime > 0.3) { clearTimeout(limit); done(); } });
				video.addEventListener("error", () => failed(new Error(video.error?.message ?? "it could not be decoded")));
			});
			return { seconds: video.duration, width: video.videoWidth, height: video.videoHeight };
		});
	} finally {
		await context.close();
	}
}

const opts = options(process.argv.slice(2));
const page = await writePage();
console.log(`wrote ${relative(process.cwd(), page)}`);
if (!opts.page) {
	const browser = await launch();
	let bad = 0;
	try {
		for (const name of opts.names) {
			for (const scheme of SCHEMES) {
				let label = `${name}-${scheme}.webm`;
				try {
					const { file, times } = await record(browser, page, name, scheme);
					label = `${relative(process.cwd(), file)}  ${(statSync(file).size / 1024).toFixed(0)} KB`;
					const seen = await play(browser, file);
					const want = durationOf(ALL[name], STEP_MS) / 1000;
					const ok = seen.width === SIZE.width && seen.height === SIZE.height && (!Number.isFinite(seen.seconds) || seen.seconds >= want);
					if (!ok) bad += 1;
					else if (opts.publish || VIDEOS[name]) {
						// A video that is only a video stays in out/: nothing commits or publishes it.
						const mp4 = join(VIDEOS[name] ? out : published, `${name}-${scheme}.mp4`);
						label = relative(process.cwd(), mp4);
						const size = times ? publish(file, mp4, ALL[name], times) : encode(file, mp4);
						console.log(`ok   ${label}  ${(size / 1024).toFixed(0)} KB`);
						label = `${name}-${scheme}.webm`;
					}
					console.log(`${ok ? "ok " : "BAD"}  ${label}  ${seen.width}x${seen.height}  ${Number.isFinite(seen.seconds) ? `${seen.seconds.toFixed(1)}s` : "plays"}${ok ? "" : `  (wanted ${SIZE.width}x${SIZE.height}, at least ${want.toFixed(1)}s)`}`);
				} catch (e) {
					bad += 1;
					console.log(`BAD  ${label}  ${e.message.split("\n")[0]}`);
				}
			}
		}
	} finally {
		await browser.close();
	}
	if (bad) fail(`${bad} video${bad === 1 ? "" : "s"} did not come out right`);
	console.log(`recorded ${opts.names.length * SCHEMES.length} videos in ${relative(process.cwd(), out) || "."}`);
}
