// One paused GSAP timeline over what draw.js drew. HyperFrames asks for a time and takes a picture, so everything that
// moves is a tween here: no CSS animation, timer or random number, and any moment draws the same whatever came before.
import { gsap } from "gsap";
import { letters } from "./draw.js";
import { DESIGN_PICKED, DURATION, MENU_OPEN, PICKED, POINTER, POSTER_AT, WINDOWS } from "./scenes.js";

const IN = "power3.out";
const MOVE = "power3.inOut";

/** Where each window rests, as its centre from the middle of the stage, and its size (1 is style.css's). */
const SIDE = 449;
const BESIDE = 60; // under one line of words
const LOW = 116; // under two
const PLACE = {
	lowLeft: { x: -SIDE, y: LOW, scale: 1 },
	lowRight: { x: SIDE, y: LOW, scale: 1 },
	left: { x: -SIDE, y: BESIDE, scale: 1 },
	right: { x: SIDE, y: BESIDE, scale: 1 },
	middle: { x: 0, y: BESIDE, scale: 1 },
	close: { x: 0, y: 92, scale: 1.18 },
	low: { x: 0, y: LOW, scale: 1 },
};

/** An element's box in the pixels of `within`'s own coordinates, whatever the zoom and scale around it. */
function boxIn(node, within) {
	const a = node.getBoundingClientRect();
	const b = within.getBoundingClientRect();
	const k = b.width / within.offsetWidth || 1;
	return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, width: a.width / k, height: a.height / k };
}

const itemIn = (layer, id) => layer.body.querySelector(`[data-ticket="${id}"], [data-item="${id}"]`);

/** Shows a window's steps in turn. What a step adds comes in, and a ticket that changed lane moves to the new one. */
function playSteps(tl, win) {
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
				tl.fromTo(node, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: IN }, layer.at);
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
function type(tl, win, { id, at, for: seconds }) {
	for (const [n, layer] of win.layers.entries()) {
		const item = itemIn(layer, id);
		if (!item) continue;
		const text = item.querySelector(".product-demo-said, .intro-typed-box") ?? item;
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
function rest(el, place) {
	gsap.set(el, place);
	return () => gsap.set(el, { x: 0, y: 0, scale: 1 });
}

/** A scene's words: each line comes up `wait` after the scene starts, and all leave just before the next scene. */
function say(tl, scene, { stagger = 0.15, wait = 0.05 } = {}) {
	const { el, lines, start, end } = scene;
	if (start > 0) tl.set(el, { autoAlpha: 1 }, start);
	else gsap.set(el, { autoAlpha: 1 });
	const parts = [el.querySelector(".intro-logo"), ...lines].filter(Boolean);
	parts.forEach((line, n) => start > 0 && tl.fromTo(line, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.5, ease: IN }, start + wait + n * stagger));
	if (end < DURATION) tl.to(el, { autoAlpha: 0, duration: 0.25, ease: "power1.in" }, end - 0.25);
}

/** The timeline. `poster` keeps the menu open beside the finished session, as the poster shows both. */
export function animate(drawn, { poster = false } = {}) {
	const { words, windows, menu, stage } = drawn;
	const tl = gsap.timeline({ paused: true });
	const el = (name) => windows[name].el;
	const picked = windows.app.layers[0].body.querySelectorAll(".hel-list-row")[PICKED];
	const designs = [...windows.queue.layers.map((layer) => itemIn(layer, "designs")).find(Boolean).children];

	// The menu hangs from the row it is about.
	const row = boxIn(picked, menu.el.parentElement);
	gsap.set(menu.el, { x: row.x + row.width * 0.3, y: row.y + row.height * 0.75 });
	const targets = { row: picked, session: menu.items[1], send: windows.queue.layers[0].body.querySelector(".hel-composer button"), first: designs[0], second: designs[1], third: designs[2] };

	point(tl, drawn, targets);
	for (const win of Object.values(windows)) playSteps(tl, win);
	for (const [name, spec] of Object.entries(WINDOWS)) for (const typed of spec.typed ?? []) type(tl, windows[name], typed);
	gsap.set([...Object.values(windows).map((w) => w.el), ...Object.values(words).map((w) => w.el), menu.el, drawn.pointer], { autoAlpha: 0 });
	for (const win of Object.values(windows)) gsap.set(win.layers.map((l) => l.el), { autoAlpha: 0 });

	for (const scene of Object.values(words)) say(tl, scene, { problem: { stagger: 0.6 } }[scene.id]);

	const enter = (name, place, at, from = {}) => tl.fromTo(el(name), { ...place, y: place.y + 50, autoAlpha: 0, ...from }, { ...place, autoAlpha: 1, duration: 0.6, ease: IN, immediateRender: false }, at);
	const leave = (name, at, to = {}) => tl.to(el(name), { autoAlpha: 0, duration: 0.3, ease: "power1.in", ...to }, at);

	// The headline is there from the first frame: a feed shows that frame before the video plays.
	enter("build", PLACE.middle, 4.05);
	leave("build", 11.75);
	// The app is in one window and the agent in another, until they come together.
	enter("work", PLACE.lowLeft, 12.05);
	enter("terminal", PLACE.lowRight, 12.6);
	tl.to([el("work"), el("terminal")], { x: 0, duration: 0.55, ease: "power3.in" }, 17.3);
	tl.to([el("work"), el("terminal")], { autoAlpha: 0, scale: 0.9, duration: 0.25, ease: "power1.in" }, 17.75);
	// The same app up close, its menu, then the session beside it.
	enter("app", PLACE.close, 18, { y: PLACE.close.y, scale: 1.15 });
	tl.fromTo(menu.el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, immediateRender: false }, MENU_OPEN.from);
	tl.set(menu.items[1], { className: "menu-item selected" }, MENU_OPEN.picked);
	tl.to(menu.el, { autoAlpha: 0, duration: 0.12 }, MENU_OPEN.until);
	if (poster) {
		// Under the same book as it is by then, and clear of the session beside it.
		const book = boxIn(windows.app.layers.at(-1).body.querySelectorAll(".hel-list-row")[PICKED], menu.el.parentElement);
		tl.set(menu.el, { autoAlpha: 1, x: book.x + book.width * 0.15, y: book.y + book.height }, POSTER_AT - 0.1);
	}
	tl.to(el("app"), { ...PLACE.left, duration: 0.8, ease: MOVE }, 21.8);
	enter("session", PLACE.right, 22.2, { y: PLACE.right.y, x: PLACE.right.x + 160 });
	leave("app", 27.75);
	leave("session", 27.75);
	// The ticket: an idea, three designs, the picked one built, and the app with it.
	enter("queue", PLACE.low, 28.05);
	tl.set(designs[0], { outlineColor: "var(--interactive-accent)" }, DESIGN_PICKED);
	tl.to(designs.slice(1), { opacity: 0.35, duration: 0.3 }, DESIGN_PICKED);
	leave("queue", 40.7);
	enter("result", PLACE.low, 41, { y: PLACE.low.y, scale: 0.96 });
	leave("result", 43.75);

	tl.set(stage, { opacity: 1 }, DURATION); // the timeline is as long as the video
	return tl;
}

