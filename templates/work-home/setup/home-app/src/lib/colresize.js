// Column widths a person can drag. The table is `fixed` with a <colgroup> (the kit's `width` on each column); this adds a
// grip to each header's right edge. Dragging changes the <col> directly (no redraw, so the drag stays smooth) and the
// new widths are handed to `onChange` when the pointer is released. Double-clicking a grip restores that column's default.

export const MIN_COL = 64;

/** The width in pixels of each column: the saved one, else the default, never under MIN_COL. */
export function widthsFor(keys, saved = {}, defaults = {}, fallback = 160) {
	const out = {};
	for (const k of keys) {
		const v = Number(saved?.[k]);
		out[k] = Math.max(MIN_COL, Number.isFinite(v) && v > 0 ? Math.round(v) : defaults[k] ?? fallback);
	}
	return out;
}

/** Adds the grips to a table the kit drew. `widths` is `{ key: px }`; `onChange(next)` gets the full map after a drag or reset. */
export function attachResize(tableEl, widths, defaults, onChange) {
	const doc = tableEl.ownerDocument;
	const current = { ...widths };
	const fit = () => { tableEl.style.minWidth = `${Object.values(current).reduce((a, b) => a + b, 0)}px`; };
	fit();
	const cols = [...tableEl.querySelectorAll("colgroup col")];
	[...(tableEl.tHead?.rows[0]?.cells ?? [])].forEach((th, i) => {
		const col = cols[i];
		if (!col) return;
		const key = col.dataset.col;
		const grip = doc.createElement("span");
		grip.className = "home-col-grip";
		grip.setAttribute("role", "separator");
		grip.setAttribute("aria-orientation", "vertical");
		grip.title = "Drag to resize, double-click to reset";
		const set = (px) => { current[key] = Math.max(MIN_COL, Math.round(px)); col.style.width = `${current[key]}px`; fit(); };
		grip.addEventListener("click", (e) => e.stopPropagation());
		grip.addEventListener("dblclick", (e) => { e.stopPropagation(); set(defaults[key] ?? 160); onChange({ ...current }); });
		grip.addEventListener("pointerdown", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const startX = e.clientX;
			const startW = current[key];
			grip.setPointerCapture?.(e.pointerId);
			grip.classList.add("is-dragging");
			const move = (ev) => set(startW + ev.clientX - startX);
			const up = () => {
				grip.classList.remove("is-dragging");
				grip.removeEventListener("pointermove", move);
				grip.removeEventListener("pointerup", up);
				grip.removeEventListener("pointercancel", up);
				onChange({ ...current });
			};
			grip.addEventListener("pointermove", move);
			grip.addEventListener("pointerup", up);
			grip.addEventListener("pointercancel", up);
		});
		th.append(grip);
	});
}
