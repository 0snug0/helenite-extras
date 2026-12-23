// What a demo shows at a step. A demo is data: `{ name, label, head, rail, steps }`, and each step changes the frame
// the one before it left:
//
//   { ms, caption, head, accent, narrow, rail: { items, active }, stage: { … }, add: [item], set: { id: patch }, remove: [id] }
//
// `accent` recolours the window (`violet`, `teal`, `rose` or `orange`; "none" goes back to the theme's own).
// `narrow` shrinks the window to a narrow pane's width (`false` widens it again).
// `stage` is what a filmed video's window shows around the items (scripts/team); its keys are merged, step after step.
// `caption`, `head`, `accent`, `narrow`, `rail` and `stage` stay until a later step changes them. An item is `{ id, kind, … }` (scene.js draws each
// kind). Nothing here touches the page, so a frame can be worked out for any step, in any order.

/** The frame after steps 0 to `index`: `{ caption, head, accent, narrow, rail, items, fresh, added }`. `fresh` holds the ids step `index` added or changed, `added` only those it added. */
export function frameAt(demo, index) {
	const frame = { caption: "", head: demo.head ?? "", accent: "", narrow: false, rail: { title: "", items: [], active: null, ...demo.rail }, stage: {}, items: [], fresh: new Set(), added: new Set() };
	const last = Math.min(index, demo.steps.length - 1);
	for (let i = 0; i <= last; i++) {
		const step = demo.steps[i];
		const now = i === last;
		if (step.caption !== undefined) frame.caption = step.caption;
		if (step.head !== undefined) frame.head = step.head;
		if (step.accent !== undefined) frame.accent = step.accent === "none" ? "" : step.accent;
		if (step.narrow !== undefined) frame.narrow = Boolean(step.narrow);
		if (step.rail) frame.rail = { ...frame.rail, ...step.rail };
		if (step.stage) frame.stage = { ...frame.stage, ...step.stage };
		if (step.remove) frame.items = frame.items.filter((item) => !step.remove.includes(item.id));
		for (const [id, patch] of Object.entries(step.set ?? {})) {
			const at = frame.items.findIndex((item) => item.id === id);
			if (at < 0) continue;
			frame.items[at] = { ...frame.items[at], ...patch };
			if (now) frame.fresh.add(id);
		}
		for (const item of step.add ?? []) {
			frame.items = [...frame.items.filter((other) => other.id !== item.id), item];
			if (now) {
				frame.fresh.add(item.id);
				frame.added.add(item.id);
			}
		}
	}
	return frame;
}

/** How long one pass over the steps takes, in ms. */
export const durationOf = (demo, fallback) => demo.steps.reduce((sum, step) => sum + (step.ms ?? fallback), 0);

/**
 * Steps that write `item.text` a few words at a time: the first adds the item, the rest lengthen it, and the last takes
 * the caret away. `first` is merged into the first step (a caption, a head), `ms` is the time per piece and `rest` how
 * long the finished text stays before the next step.
 */
export function typeIn(item, { ms = 140, rest = 700, ...first } = {}) {
	const words = item.text.split(/(?<=\s)/);
	const size = Math.max(1, Math.ceil(words.length / 6));
	const pieces = [];
	for (let i = size; i < words.length; i += size) pieces.push(words.slice(0, i).join(""));
	const steps = pieces.map((text, n) => (n === 0 ? { ms, ...first, add: [{ ...item, text, typing: true }] } : { ms, set: { [item.id]: { text } } }));
	const done = { ms: rest, ...(steps.length ? { set: { [item.id]: { text: item.text, typing: false } } } : { ...first, add: [{ ...item, typing: false }] }) };
	return [...steps, done];
}
