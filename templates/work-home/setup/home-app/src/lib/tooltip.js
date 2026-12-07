// Tooltips that appear half a second after the pointer rests on something, in place of the browser's own (which waits
// longer, and not the same time everywhere). It reads what an element already says: its `title`, else the `aria-label`
// of a button with no text of its own (an icon button). The browser's `title` is moved to `data-tip` on the first hover
// so only one tooltip shows.

export const TIP_DELAY_MS = 500;

/** The text to show for `el`, or "": data-tip, else title, else an icon-only button's aria-label. */
export function tipOf(el) {
	const own = el.dataset?.tip ?? el.getAttribute("title");
	if (own) return own;
	const isIconButton = (el.tagName === "BUTTON" || el.getAttribute("role") === "button") && !el.textContent.trim();
	return isIconButton ? el.getAttribute("aria-label") ?? "" : "";
}

const EDGE = 4; // the least distance between a tip and the viewport's edge, in pixels

/**
 * Where the tip goes: below the target, centred, kept at least 4 px inside the viewport on both axes (all in pixels).
 * It goes above when there is no room below; a tip wider or taller than the view starts at 4 on that axis.
 */
export function tipPosition(target, tip, view, gap = 6) {
	const clamp = (v, size, span) => Math.max(EDGE, Math.min(v, span - size - EDGE));
	const left = clamp(target.left + target.width / 2 - tip.width / 2, tip.width, view.width);
	let top = target.bottom + gap;
	if (top + tip.height > view.height - EDGE) top = target.top - tip.height - gap;
	return { left, top: clamp(top, tip.height, view.height) };
}

// One tip per document, shared by every caller, so two never stack: showing one replaces the other.
const tips = new WeakMap(); // document -> { el, owner }

/** Shows `text` under `rect` (a viewport rectangle) in the document's one `.home-tip`. No text, no tip. */
export function showTipFor(doc, rect, text, owner = null) {
	if (!text) { hideTip(doc); return; }
	const win = doc.defaultView;
	let t = tips.get(doc);
	if (!t) {
		const el = doc.createElement("div");
		el.className = "home-tip";
		el.setAttribute("role", "tooltip");
		t = { el, owner: null };
		tips.set(doc, t);
	}
	t.owner = owner;
	t.el.textContent = text;
	t.el.style.left = "0px";
	t.el.style.top = "0px";
	if (!t.el.isConnected) doc.body.append(t.el);
	const { left, top } = tipPosition(rect, t.el.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight });
	t.el.style.left = `${left}px`;
	t.el.style.top = `${top}px`;
}

/** Hides the document's tip; with `owner`, only when that owner showed it (so one caller never hides another's tip). */
export function hideTip(doc, owner) {
	const t = tips.get(doc);
	if (!t || (owner !== undefined && t.owner !== owner)) return;
	t.el.remove();
	t.owner = null;
}

/** Starts showing tooltips for everything inside `root`. Returns a function that stops. `delay` is for tests. */
export function installTooltips(root, delay = TIP_DELAY_MS) {
	const doc = root.ownerDocument;
	const win = doc.defaultView;
	let timer = 0;
	let current = null;
	const owner = {};

	const hide = () => {
		win.clearTimeout(timer);
		timer = 0;
		current = null;
		hideTip(doc, owner);
	};
	const show = (el, text) => showTipFor(doc, el.getBoundingClientRect(), text, owner);
	const onOver = (e) => {
		const el = e.target.closest?.("[title], [data-tip], button[aria-label], [role=button][aria-label]");
		if (!el || !root.contains(el) || el === current) return;
		const text = tipOf(el);
		hide();
		if (!text) return;
		if (el.hasAttribute("title")) { el.dataset.tip = el.getAttribute("title"); el.removeAttribute("title"); }
		current = el;
		timer = win.setTimeout(() => { if (current === el && el.isConnected) show(el, text); }, delay);
	};
	const onOut = (e) => { if (current && !current.contains(e.relatedTarget)) hide(); };

	root.addEventListener("mouseover", onOver);
	root.addEventListener("mouseout", onOut);
	root.addEventListener("mousedown", hide);
	root.addEventListener("keydown", hide);
	win.addEventListener("scroll", hide, true);
	return () => {
		root.removeEventListener("mouseover", onOver);
		root.removeEventListener("mouseout", onOut);
		root.removeEventListener("mousedown", hide);
		root.removeEventListener("keydown", hide);
		win.removeEventListener("scroll", hide, true);
		hide();
	};
}
