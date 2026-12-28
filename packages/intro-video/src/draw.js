// Draws the whole video at load: every scene's words and every step of every window, all of them hidden. Windows are
// the demos' (packages/demos), so they look like the site's; the kinds only the video has are drawn here from
// design-system parts. Returns the elements timeline.js moves.
import { card, composer, dropdown, field, listRow, meter, renderIcon } from "@helenite/ui-kit";
import { frameAt } from "@helenite/demos/frame";
import { drawBody, drawRail } from "@helenite/demos/scene";
import logo from "../../../docs/brand/helenite-logo-dark.svg";
import { MORE } from "./kinds.js";
import { MENU, SCENES, SCHEMES, WINDOWS } from "./scenes.js";

export const el = (parent, cls, text) => {
	const node = parent.ownerDocument.createElement("div");
	node.className = cls;
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};

/** The list with each book's progress, drawn one of three ways (`look`). */
function drawProgress(parent, item) {
	const box = card(parent, { title: item.title, ...(item.id === "app" ? { icon: "book-open" } : {}), compact: true });
	for (const { title, read } of item.rows) {
		const row = el(box.body, `intro-progress is-${item.look}`);
		if (item.look === "bar") { meter(row, { value: read, max: 100, label: title, layout: "stacked", showText: true, text: `${read}%` }); continue; }
		listRow(row, { title, ...(item.look === "number" ? { status: { text: `${read}%`, tone: read === 100 ? "success" : read ? "accent" : "default" } } : {}) });
		if (item.look === "ring") el(row, "intro-ring").style.setProperty("--read", `${read}%`);
	}
	return box.el;
}

/** The kinds a demo does not have. */
const KINDS = {
	progress: drawProgress,
	designs(parent, item) {
		const row = el(parent, "intro-designs");
		for (const design of item.designs) drawProgress(row, design);
		return row;
	},
	setting(parent, item) {
		const box = card(parent, { compact: true });
		dropdown(field(box.body, { label: item.title }).control, { options: item.options, value: item.value });
		return box.el;
	},
	// One dropdown and its open list. The list rolls under a marked middle row; the timeline moves it and swaps the
	// dropdown's value, so each value is a dropdown of its own, on top of each other.
	picker(parent, item) {
		const box = card(parent, { compact: true });
		const values = el(field(box.body, { label: item.title }).control, "intro-values");
		for (const { id, name } of item.themes) dropdown(el(values, "intro-value"), { options: [{ value: id, text: name }], value: id });
		const list = el(box.body, "menu intro-wheel");
		el(list, "intro-mark");
		const strip = el(list, "intro-strip");
		// Two more at each end, so the first and the last have neighbours too.
		for (const { name } of [...item.themes.slice(-2), ...item.themes, ...item.themes.slice(0, 2)]) el(el(strip, "menu-item"), "menu-item-title", name);
		return box.el;
	},
	context(parent, item) {
		const box = card(parent, { title: item.title, icon: item.icon, compact: true });
		box.body.textContent = item.text;
		return box.el;
	},
	composer(parent, item) {
		const box = card(parent, { title: item.title, icon: item.icon, compact: true });
		// The text is letters the timeline shows one by one, so the box is an element and not a textarea.
		composer(box.body, {
			rows: 1, submitLabel: "Add", submitIcon: "arrow-up", onSubmit: () => false,
			createInput: (host) => Object.assign(el(host, "intro-typed-box", item.text), { value: item.text, readOnly: true, selectionStart: null, setSelectionRange() {} }),
		});
		return box.el;
	},
};

/** Splits an element's text into one hidden-able element per letter; words stay whole when the line wraps. */
export function letters(node) {
	const doc = node.ownerDocument;
	const out = [];
	const words = node.textContent.split(/(\s+)/);
	node.replaceChildren();
	for (const word of words) {
		const whole = node.appendChild(doc.createElement("span"));
		if (word.trim()) whole.className = "intro-word";
		for (const char of word) {
			const letter = whole.appendChild(doc.createElement("span"));
			letter.textContent = char;
			out.push(letter);
		}
	}
	return out;
}

const ALL = { ...KINDS, ...MORE };

/** One window with all its steps on top of each other: `{ el, layers: [{ at, body, rail, frame }] }`. */
function drawWindow(stage, name, spec) {
	const root = el(stage, `intro-window${spec.dialog ? " is-dialog" : ""}`);
	root.dataset.window = name;
	// A window of the site's video takes its size from style.css, by name; any other says its own.
	if (spec.size) Object.assign(root.style, { width: `${spec.size.width}px`, height: `${spec.size.height}px` }), root.style.setProperty("--intro-zoom", String(spec.size.zoom));
	const win = el(el(root, "product-demo"), "product-demo-win");
	const layers = spec.steps.map((step, index) => {
		const layer = el(win, "intro-layer");
		const frame = frameAt(spec, index);
		const rail = spec.rail ? el(layer, "product-demo-rail") : null;
		if (rail) drawRail(rail, frame.rail);
		const body = el(layer, "product-demo-body");
		drawBody(body, frame, ALL);
		return { at: step.at, el: layer, body, rail, frame };
	});
	return { name, el: root, layers };
}

function drawWords(stage, scene) {
	const words = el(stage, `intro-words${scene.big ? " is-big" : ""}${scene.logo ? " is-end" : ""}`);
	words.dataset.scene = scene.id;
	if (scene.logo) el(words, "intro-logo").innerHTML = logo;
	const lines = scene.lines.map((line) => el(words, "intro-line", line));
	return { ...scene, el: words, lines };
}

/** The app's own menu, as its context menu draws one: over the window and not cut by it. */
function drawMenu(host, entries) {
	const menu = el(el(host, "intro-over"), "menu intro-menu");
	const items = entries.map(({ text, icon }) => {
		const item = el(menu, "menu-item");
		renderIcon(el(item, "menu-item-icon"), icon);
		el(item, "menu-item-title", text);
		return item;
	});
	return { el: menu, items };
}

/** A video's words, windows and pointer. `video` is its data: `{ SCENES, WINDOWS }`. */
export function drawStage(stage, video) {
	const words = Object.fromEntries(video.SCENES.map((scene) => [scene.id, drawWords(stage, scene)]));
	const windows = Object.fromEntries(Object.entries(video.WINDOWS).map(([name, spec]) => [name, drawWindow(stage, name, spec)]));
	// What dims the windows under a dialog.
	const scrim = el(stage, "intro-scrim");
	const pointer = el(stage, "intro-pointer");
	renderIcon(pointer, "mouse-pointer-2");
	return { stage, words, windows, scrim, pointer };
}

/** The site's video (scenes.js), with its two menus. */
export function draw(stage) {
	const { words, windows, pointer } = drawStage(stage, { SCENES, WINDOWS });
	const menu = drawMenu(windows.app.el, MENU);
	const schemes = drawMenu(windows.scheme.el, SCHEMES.map(({ value, text }) => ({ text, icon: value === "light" ? "sun" : "moon" })));
	return { stage, words, windows, menu, schemes, pointer };
}
