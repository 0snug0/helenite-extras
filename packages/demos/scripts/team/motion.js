// What moves on the stage. The window is drawn again at each step, so movement is worked out from where things were:
// an element with a key slides from its old place to its new one, the pointer travels to the element a step names,
// and the camera closes in on one. Places are layout places (offsets), so a camera half way through a move does not
// bend them.

export const MOVE_MS = 520;
const EASE = "cubic-bezier(0.3, 0.1, 0.2, 1)";

/** Where `node` is inside `root`, in layout pixels: `{ x, y, w, h }`. */
export function placeOf(node, root) {
	let x = 0;
	let y = 0;
	for (let at = node; at && at !== root; at = at.offsetParent) {
		x += at.offsetLeft;
		y += at.offsetTop;
	}
	return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

/** The place of every keyed element in `root`, by key. */
export function measure(root) {
	const places = new Map();
	for (const node of root.querySelectorAll("[data-k]")) places.set(node.dataset.k, placeOf(node, root));
	return places;
}

/** Slides each keyed element from its place in `before` to where it is now. `skip` holds keys that only just came in. */
export function slide(root, before, skip = new Set()) {
	for (const node of root.querySelectorAll("[data-k]")) {
		const was = before.get(node.dataset.k);
		if (!was || skip.has(node.dataset.k) || typeof node.animate !== "function") continue;
		const now = placeOf(node, root);
		const dx = was.x - now.x;
		const dy = was.y - now.y;
		if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
		node.classList.add("is-moving");
		node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: MOVE_MS, easing: EASE }).finished.then(() => node.classList.remove("is-moving"), () => {});
	}
}

/** Where the pointer rests when a step names nothing to point at, as a share of the window. */
const REST = { x: 0.56, y: 0.9 };

/** The pointer's tip for the element marked `name` in `root`: a little inside its lower right, or the rest place. */
export function pointAt(root, name) {
	const node = name && name !== "rest" ? root.querySelector(`[data-p="${name}"]`) : null;
	if (!node) return { x: root.offsetWidth * REST.x, y: root.offsetHeight * REST.y };
	const at = placeOf(node, root);
	return { x: at.x + Math.min(at.w * 0.6, at.w - 6), y: at.y + Math.min(at.h * 0.6, at.h - 4) };
}

/**
 * The camera's transform for a close look at the element marked `name`, `scale` times: it is centred where the edges
 * of the window allow. With no element, the whole window.
 */
export function cameraOn(root, name, scale = 1) {
	const node = name ? root.querySelector(`[data-p="${name}"]`) : null;
	if (!node || scale <= 1) return "none";
	const at = placeOf(node, root);
	const w = root.offsetWidth;
	const h = root.offsetHeight;
	const clamp = (v, low) => Math.min(0, Math.max(low, v));
	const x = clamp(w / 2 - (at.x + at.w / 2) * scale, w - w * scale);
	const y = clamp(h / 2 - (at.y + at.h / 2) * scale, h - h * scale);
	return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale})`;
}
