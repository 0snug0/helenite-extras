// Plays a video that is all data (src/videos/): one paused GSAP timeline, as timeline.js makes for the site's video,
// built from the video's own lists. `STAGE` says when each window comes, moves and goes; `POINTER` what is pressed.
import { gsap } from "gsap";
import { MOVE, POP, boxIn, itemIn, playSteps, rest, say, type } from "./timeline.js";

/**
 * Where a window rests: its centre from the middle of the stage (`x` says another), and how
 * much larger it is shown while alone (`scale`). Its top edge sits under the words, one line or two (`lines`). */
const SIDE = 449;
const TOP = { 1: 236, 2: 328 };
const X = { left: -SIDE, right: SIDE, middle: 0, over: 0 };
export function placeOf(spec, { to, lines = 1, x = X[to], scale = 1 }) {
	const height = (spec.size?.height ?? 690) * scale;
	// A dialog sits over the middle of the windows it covers.
	const y = to === "over" ? TOP[lines] + 12 + height / 2 - 540 : TOP[lines] + height / 2 - 540;
	return { x, y, scale };
}

/** The step of a window that shows just before `at`. */
const layerAt = (win, at) => win.layers.findLast((layer) => layer.at < at) ?? win.layers[0];

/** Where a window is at a time, from its entry in STAGE. */
function placeAt(entry, spec, at) {
	const move = (entry.moves ?? []).findLast((m) => m.at < at);
	return placeOf(spec, move ?? entry);
}

/** The part a pointer move names: `[item id, selector inside it]`, in the step shown then. */
export function partAt(win, [id, selector], at) {
	const item = itemIn(layerAt(win, at), id);
	const part = selector ? item?.querySelector(selector) : item;
	if (!part) throw new Error(`the pointer finds no ${id} ${selector ?? ""} in ${win.name} at ${at.toFixed(2)}s`);
	return part;
}

function point(tl, drawn, video) {
	const { pointer, stage, windows } = drawn;
	const shape = pointer.firstElementChild;
	for (const { window: name, from, moves, until } of video.POINTER) {
		const entry = video.STAGE.find((one) => one.window === name && one.in <= from && from < one.out);
		const spots = moves.map(({ at, to }) => {
			const undo = rest(windows[name].el, placeAt(entry, video.WINDOWS[name], at));
			const box = boxIn(partAt(windows[name], to, at), stage);
			undo();
			return { x: box.x + box.width * 0.5, y: box.y + box.height * 0.6 };
		});
		tl.set(pointer, { x: spots[0].x + 260, y: spots[0].y + 220 }, from);
		tl.fromTo(pointer, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, immediateRender: false }, from);
		let last = from;
		moves.forEach(({ at, click }, n) => {
			const start = Math.max(last, at - 0.7);
			tl.to(pointer, { ...spots[n], duration: at - start, ease: MOVE }, start);
			if (click) tl.fromTo(shape, { scale: 1 }, { scale: 0.8, duration: 0.09, repeat: 1, yoyo: true, immediateRender: false }, at - 0.05);
			last = at + 0.15;
		});
		tl.to(pointer, { autoAlpha: 0, duration: 0.2 }, until);
	}
}

/** A changed item's new part (`pop`, a selector inside it) comes in as a new item does. */
function popParts(tl, win) {
	win.layers.forEach((layer, n) => {
		if (n === 0) return;
		for (const id of layer.frame.fresh) {
			const item = layer.frame.items.find((one) => one.id === id);
			const node = item?.pop && itemIn(layer, id);
			if (node) tl.fromTo([...node.querySelectorAll(item.pop)], { opacity: 0, y: 10, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, stagger: 0.1, ease: POP }, layer.at);
		}
	});
}

/** The timeline of `video`. `poster` is taken at the video's POSTER_AT, which needs nothing of its own. */
export function play(drawn, video) {
	const { words, windows, scrim, pointer } = drawn;
	const tl = gsap.timeline({ paused: true });
	point(tl, drawn, video);
	for (const win of Object.values(windows)) { playSteps(tl, win); popParts(tl, win); }
	for (const [name, spec] of Object.entries(video.WINDOWS)) for (const typed of spec.typed ?? []) type(tl, windows[name], typed);
	gsap.set([...Object.values(windows).map((w) => w.el), ...Object.values(words).map((w) => w.el), pointer], { autoAlpha: 0 });
	for (const win of Object.values(windows)) gsap.set(win.layers.map((l) => l.el), { autoAlpha: 0 });
	for (const scene of Object.values(words)) say(tl, scene, { duration: video.DURATION });

	for (const entry of video.STAGE) {
		const { el } = windows[entry.window];
		const spec = video.WINDOWS[entry.window];
		const place = placeOf(spec, entry);
		// A dialog grows from its middle over a dimmed stage; a window comes up from below, or from the side it is on.
		const from = spec.dialog ? { scale: place.scale * 0.92 } : entry.to === "right" && entry.slide ? { x: place.x + 260 } : { y: place.y + 90, scale: place.scale * 0.9 };
		tl.fromTo(el, { ...place, ...from, autoAlpha: 0 }, { ...place, autoAlpha: 1, duration: spec.dialog ? 0.3 : 0.55, ease: POP, immediateRender: false }, entry.in);
		if (spec.dialog) {
			tl.fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 0.6, duration: 0.25, immediateRender: false }, entry.in);
			tl.to(scrim, { autoAlpha: 0, duration: 0.25 }, entry.out);
		}
		for (const move of entry.moves ?? []) tl.to(el, { ...placeOf(spec, move), duration: 0.8, ease: MOVE }, move.at);
		if (entry.out < video.DURATION) tl.to(el, { autoAlpha: 0, duration: 0.25, ease: "power1.in" }, entry.out);
	}
	const logo = words[video.SCENES.at(-1).id].el.querySelector(".intro-logo");
	if (logo) tl.fromTo(logo, { scale: 1 }, { scale: 1.07, duration: 0.12, ease: "power2.out", repeat: 1, yoyo: true, immediateRender: false }, video.SCENES.at(-1).start + 1.6);
	tl.set(drawn.stage, { opacity: 1 }, video.DURATION); // the timeline is as long as the video
	return tl;
}
