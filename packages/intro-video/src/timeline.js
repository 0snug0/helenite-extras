// One paused GSAP timeline over what draw.js drew. HyperFrames asks for a time and takes a picture, so everything that
// moves is a tween here: no CSS animation, timer or random number, and any moment draws the same whatever came before.
import { gsap } from "gsap";
import { letters } from "./draw.js";
import { DESIGN_PICKED, DURATION, MENU_OPEN, MOMENTS, PICKED, POINTER, POSTER_AT, SCENES, SCHEME_MENU, SLATE_ON, SWITCHES, WINDOWS } from "./scenes.js";
import { THEMES, themeClass } from "./themes.js";

export const IN = "power3.out";
export const POP = "back.out(1.6)";
export const MOVE = "power3.inOut";

/** Where each window rests, as its centre from the middle of the stage, and its size (1 is style.css's). */
const SIDE = 449;
const BESIDE = 60; // under one line of words
const LOW = 116; // under two
const PLACE = {
	left: { x: -SIDE, y: BESIDE, scale: 1 },
	right: { x: SIDE, y: BESIDE, scale: 1 },
	middle: { x: 0, y: BESIDE, scale: 1 },
	close: { x: 0, y: 92, scale: 1.18 },
	low: { x: 0, y: LOW, scale: 1 },
};

/** An element's box in the pixels of `within`'s own coordinates, whatever the zoom and scale around it. */
export function boxIn(node, within) {
	const a = node.getBoundingClientRect();
	const b = within.getBoundingClientRect();
	const k = b.width / within.offsetWidth || 1;
	return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, width: a.width / k, height: a.height / k };
}

export const itemIn = (layer, id) => layer.body.querySelector(`[data-ticket="${id}"], [data-item="${id}"]`);

/** Shows a window's steps in turn. What a step adds comes in, and a ticket that changed lane moves to the new one. */
export function playSteps(tl, win) {
	win.layers.forEach((layer, n) => {
		const before = win.layers[n - 1];
		if (before) tl.set(before.el, { autoAlpha: 0 }, layer.at);
		tl.set(layer.el, { autoAlpha: 1 }, layer.at);
		if (!before) return;
		for (const id of layer.frame.fresh) {
			const node = itemIn(layer, id);
			const was = itemIn(before, id);
			if (!node) continue;
			if (!was) {
				tl.fromTo(node, { opacity: 0, y: 12, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: POP }, layer.at);
				continue;
			}
			const from = boxIn(was, before.el);
			const to = boxIn(node, layer.el);
			if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
			tl.fromTo(node, { x: from.x - to.x, y: from.y - to.y }, { x: 0, y: 0, duration: 0.6, ease: MOVE }, layer.at);
		}
	});
}

/** Writes an item's text letter by letter in every step that shows it; the caret sits after the newest letter. */
export function type(tl, win, { id, at, for: seconds }) {
	for (const [n, layer] of win.layers.entries()) {
		const item = itemIn(layer, id);
		if (!item) continue;
		// A step that is over before the typing starts is never seen with it.
		if (win.layers[n + 1] && win.layers[n + 1].at <= at) continue;
		const text = item.querySelector(".product-demo-said, .intro-typed-box, .intro-card-text") ?? item;
		// A step that starts once the text is written shows all of it.
		if (n > 0 && layer.at >= at + seconds) continue;
		const chars = letters(text);
		text.classList.add("intro-typed");
		const caret = text.appendChild(text.ownerDocument.createElement("div"));
		caret.className = "intro-caret";
		const start = boxIn(chars[0], text);
		tl.set(chars, { opacity: 0 }, 0);
		tl.set(caret, { x: start.x, y: start.y, opacity: 1 }, 0);
		chars.forEach((char, i) => {
			const box = boxIn(char, text);
			const when = at + (seconds * i) / chars.length;
			tl.set(char, { opacity: 1 }, when);
			tl.set(caret, { x: box.x + box.width, y: box.y }, when);
		});
		tl.set(caret, { opacity: 0 }, at + seconds + 0.35);
	}
}

/** Moves the pointer over the parts it presses. */
function point(tl, drawn, targets) {
	const { pointer, stage, windows } = drawn;
	const shape = pointer.firstElementChild;
	for (const { window: name, from, moves, until } of POINTER) {
		const spot = (to) => {
			const box = boxIn(targets[to], stage);
			return { x: box.x + box.width * (to === "row" ? 0.3 : 0.5), y: box.y + box.height * 0.6 };
		};
		// Measured where the window rests when the pointer is there.
		const undo = rest(windows[name].el, PLACE[name === "app" ? "close" : "low"]);
		const spots = moves.map(({ to }) => spot(to));
		undo();
		tl.set(pointer, { x: spots[0].x + 260, y: spots[0].y + 220 }, from);
		tl.fromTo(pointer, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, immediateRender: false }, from);
		let last = from;
		moves.forEach(({ at, click }, n) => {
			const start = Math.max(last, at - 0.7);
			if (n === 0 || spots[n].x !== spots[n - 1].x || spots[n].y !== spots[n - 1].y) tl.to(pointer, { ...spots[n], duration: at - start, ease: MOVE }, start);
			if (click) tl.fromTo(shape, { scale: 1 }, { scale: 0.8, duration: 0.09, repeat: 1, yoyo: true, immediateRender: false }, at - 0.05);
			last = at + 0.15;
		});
		tl.to(pointer, { autoAlpha: 0, duration: 0.2 }, until);
	}
}

/** Puts a window at a place now, to measure it; returns the way back. */
export function rest(el, place) {
	gsap.set(el, place);
	return () => gsap.set(el, { x: 0, y: 0, scale: 1 });
}

/** A scene's words: each line comes up `wait` after the scene starts, and all leave just before the next scene. `duration` is the video's length. */
export function say(tl, scene, { stagger = 0.15, wait = 0.05, duration = DURATION } = {}) {
	const { el, lines, start, end } = scene;
	if (start > 0) tl.set(el, { autoAlpha: 1 }, start);
	else gsap.set(el, { autoAlpha: 1 });
	const parts = [el.querySelector(".intro-logo"), ...lines].filter(Boolean);
	parts.forEach((line, n) => start > 0 && tl.fromTo(line, { opacity: 0, y: 44, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: POP }, start + wait + n * stagger));
	if (end < duration) tl.to(el, { autoAlpha: 0, duration: 0.25, ease: "power1.in" }, end - 0.25);
}

/** The timeline. `poster` keeps the menu open beside the finished session, as the poster shows both. */
export function animate(drawn, { poster = false } = {}) {
	const { words, windows, menu, schemes, stage } = drawn;
	const tl = gsap.timeline({ paused: true });
	const el = (name) => windows[name].el;
	const picked = windows.app.layers[0].body.querySelectorAll(".hel-list-row")[PICKED];
	const designs = [...windows.queue.layers.map((layer) => itemIn(layer, "designs")).find(Boolean).children];

	// The menu hangs from the row it is about.
	const row = boxIn(picked, menu.el.parentElement);
	gsap.set(menu.el, { x: row.x + row.width * 0.3, y: row.y + row.height * 0.75 });
	const targets = { row: picked, session: menu.items[1], send: windows.queue.layers[0].body.querySelector(".hel-composer button"), first: designs[0], second: designs[1], third: designs[2] };

	// The list of colour schemes hangs under the setting's dropdown.
	const select = windows.scheme.layers[0].body.querySelector("select");
	const undo = rest(windows.scheme.el, PLACE.right);
	const spot = boxIn(select, schemes.el.parentElement);
	gsap.set(schemes.el, { x: spot.x, y: spot.y + spot.height + 4 });
	undo();

	point(tl, drawn, targets);
	for (const win of Object.values(windows)) playSteps(tl, win);
	for (const [name, spec] of Object.entries(WINDOWS)) for (const typed of spec.typed ?? []) type(tl, windows[name], typed);
	gsap.set([...Object.values(windows).map((w) => w.el), ...Object.values(words).map((w) => w.el), menu.el, schemes.el, drawn.pointer], { autoAlpha: 0 });
	for (const win of Object.values(windows)) gsap.set(win.layers.map((l) => l.el), { autoAlpha: 0 });

	for (const scene of Object.values(words)) say(tl, scene);

	const enter = (name, place, at, from = {}) => tl.fromTo(el(name), { ...place, y: place.y + 90, scale: place.scale * 0.9, autoAlpha: 0, ...from }, { ...place, autoAlpha: 1, duration: 0.55, ease: POP, immediateRender: false }, at);
	const leave = (name, at, to = {}) => tl.to(el(name), { autoAlpha: 0, duration: 0.3, ease: "power1.in", ...to }, at);

	// The headline is there from the first frame: a feed shows that frame before the video plays.
	const at = Object.fromEntries(SCENES.map((scene) => [scene.id, scene]));
	const nudge = (node, when, scale = 1.07) => tl.fromTo(node, { scale: 1 }, { scale, duration: 0.12, ease: "power2.out", repeat: 1, yoyo: true, immediateRender: false }, when);
	nudge(words.line.lines[1], MOMENTS.nudge[0]);
	nudge(words.end.el.querySelector(".intro-logo"), MOMENTS.nudge[1]);
	enter("build", PLACE.middle, at.build.start);
	leave("build", at.build.end - 0.25);
	// The same app up close, its menu, then the session beside it.
	enter("app", PLACE.close, at.session.start, { y: PLACE.close.y, scale: 1 });
	tl.fromTo(menu.el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, immediateRender: false }, MENU_OPEN.from);
	tl.set(menu.items[1], { className: "menu-item selected" }, MENU_OPEN.picked);
	tl.to(menu.el, { autoAlpha: 0, duration: 0.12 }, MENU_OPEN.until);
	if (poster) {
		// Under the same book as it is by then, and clear of the session beside it.
		const book = boxIn(windows.app.layers.at(-1).body.querySelectorAll(".hel-list-row")[PICKED], menu.el.parentElement);
		tl.set(menu.el, { autoAlpha: 1, x: book.x + book.width * 0.15, y: book.y + book.height }, POSTER_AT - 0.1);
	}
	tl.to(el("app"), { ...PLACE.left, duration: 0.8, ease: MOVE }, MOMENTS.appAside);
	enter("session", PLACE.right, MOMENTS.sessionIn, { y: PLACE.right.y, x: PLACE.right.x + 260 });
	// What the session changed lights up as it arrives. GSAP needs the colours themselves, so the theme is asked.
	const theme = (name) => getComputedStyle(stage).getPropertyValue(name).trim();
	const changed = [...windows.app.layers.at(-1).body.querySelectorAll(".hel-list-row-sub")];
	tl.fromTo(changed, { opacity: 0, x: -14, color: theme("--color-green") }, { opacity: 1, x: 0, duration: 0.35, stagger: 0.12, ease: IN }, MOMENTS.changed);
	tl.to(changed, { color: theme("--text-muted"), duration: 0.6 }, MOMENTS.changed + 1.4);
	leave("app", at.session.end - 0.25);
	leave("session", at.session.end - 0.25);
	// The ticket: an idea, three designs, the picked one built, and the app with it.
	enter("queue", PLACE.low, at.ticket.start);
	tl.fromTo(designs, { opacity: 0, y: 40, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, stagger: 0.15, ease: POP }, MOMENTS.designs);
	tl.set(designs[0], { outlineColor: "var(--interactive-accent)" }, DESIGN_PICKED);
	nudge(designs[0], DESIGN_PICKED, 1.025);
	tl.to(designs.slice(1), { opacity: 0.35, duration: 0.3 }, DESIGN_PICKED);
	leave("queue", MOMENTS.queueOut, { duration: 0.2 });
	enter("result", PLACE.low, MOMENTS.result);
	const bars = [...windows.result.el.querySelectorAll(".hel-meter-fill")];
	tl.fromTo(bars, { scaleX: 0, transformOrigin: "0 50%" }, { scaleX: 1, duration: 0.9, stagger: 0.15, ease: IN }, MOMENTS.result + 0.25);
	leave("result", at.ticket.end - 0.25);

	// The built app, and beside it: the scheme goes light, a theme is asked for, then the list of themes rolls.
	const page = stage.ownerDocument.body;
	enter("themed", PLACE.left, at.scheme.start);
	enter("scheme", PLACE.right, at.scheme.start);
	tl.fromTo(schemes.el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, immediateRender: false }, SCHEME_MENU.from);
	tl.set(schemes.items[0], { className: "menu-item selected" }, (SCHEME_MENU.from + SCHEME_MENU.picked) / 2);
	tl.set(schemes.el, { autoAlpha: 0 }, SCHEME_MENU.picked);
	tl.set(page, { className: "is-light" }, SCHEME_MENU.picked);
	leave("scheme", at.scheme.end - 0.25);
	enter("prompt", PLACE.right, at.ask.start);
	tl.set(page, { className: themeClass(THEMES[0]) }, SLATE_ON);
	leave("prompt", at.ask.end - 0.25);
	enter("picker", PLACE.right, at.pick.start);
	const picker = windows.picker.layers[0].body;
	const values = [...picker.querySelectorAll(".intro-value")];
	const strip = picker.querySelector(".intro-strip");
	const rows = [...strip.children];
	const step = rows[1].offsetTop - rows[0].offsetTop;
	gsap.set(values.slice(1), { autoAlpha: 0 });
	SWITCHES.forEach((when, n) => {
		const gap = when - (SWITCHES[n - 1] ?? at.pick.start);
		const roll = Math.min(0.45, gap * 0.7);
		tl.to(strip, { y: -(n + 1) * step, duration: roll, ease: MOVE }, when - roll / 2);
		tl.set(values[n], { autoAlpha: 0 }, when);
		tl.set(values[n + 1], { autoAlpha: 1 }, when);
		tl.set(page, { className: themeClass(THEMES[n + 1]) }, when);
	});
	leave("themed", at.pick.end - 0.25);
	leave("picker", at.pick.end - 0.25);
	// The logo closes the video, in Helenite's own colours again.
	tl.set(page, { className: "" }, at.end.start);

	tl.set(stage, { opacity: 1 }, DURATION); // the timeline is as long as the video
	return tl;
}

