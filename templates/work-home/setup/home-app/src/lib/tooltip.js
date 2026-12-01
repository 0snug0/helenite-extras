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

/** Where the tip goes: below the target, centred, kept inside the viewport (all in pixels). */
export function tipPosition(target, tip, view, gap = 6) {
	let left = target.left + target.width / 2 - tip.width / 2;
	left = Math.max(4, Math.min(left, view.width - tip.width - 4));
	let top = target.bottom + gap;
	if (top + tip.height > view.height - 4) top = Math.max(4, target.top - tip.height - gap);
	return { left, top };
}

/** Starts showing tooltips for everything inside `root`. Returns a function that stops. `delay` is for tests. */
export function installTooltips(root, delay = TIP_DELAY_MS) {
	const doc = root.ownerDocument;
	const win = doc.defaultView;
	let timer = 0;
	let current = null;
	let tip = null;

	const hide = () => {
		win.clearTimeout(timer);
		timer = 0;
		current = null;
		tip?.remove();
		tip = null;
	};
	const show = (el, text) => {
		tip = doc.createElement("div");
		tip.className = "home-tip";
		tip.setAttribute("role", "tooltip");
		tip.textContent = text;
		doc.body.append(tip);
		const t = el.getBoundingClientRect();
		const box = tip.getBoundingClientRect();
		const { left, top } = tipPosition(t, box, { width: win.innerWidth, height: win.innerHeight });
		tip.style.left = `${left}px`;
		tip.style.top = `${top}px`;
	};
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
