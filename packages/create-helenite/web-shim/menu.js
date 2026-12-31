// Menus on the web.

const CHECK = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

/** The kit's menus, drawn as Helenite's `.menu`: resolves with the chosen item's id, or null when dismissed. */
export function menuOf(win) {
	const doc = win.document;
	let menuOpen = null;
	return (spec) => {
		menuOpen?.(null);
		return new Promise((resolve) => {
			const menu = doc.createElement("div");
			menu.className = "menu";
			menu.setAttribute("role", "menu");
			const close = (id) => { menu.remove(); doc.removeEventListener("pointerdown", away, true); doc.removeEventListener("keydown", esc, true); menuOpen = null; resolve(id); };
			const away = (e) => { if (!menu.contains(e.target)) close(null); };
			const esc = (e) => { if (e.key === "Escape") close(null); };
			spec.items.forEach((item, i) => {
				if (item.separator) { menu.appendChild(Object.assign(doc.createElement("div"), { className: "menu-separator" })); return; }
				const row = doc.createElement("div");
				row.className = `menu-item${item.danger ? " is-warning" : ""}${item.disabled ? " is-disabled" : ""}`;
				row.setAttribute("role", item.checked === undefined ? "menuitem" : "menuitemcheckbox");
				if (item.checked !== undefined) row.setAttribute("aria-checked", String(item.checked));
				row.tabIndex = -1;
				const mark = doc.createElement("span");
				mark.className = "menu-item-icon";
				if (item.checked) mark.innerHTML = CHECK;
				const title = doc.createElement("span");
				title.className = "menu-item-title";
				title.textContent = item.label ?? "";
				row.append(mark, title);
				if (!item.disabled) row.addEventListener("click", () => close(item.id ?? String(i)));
				menu.appendChild(row);
			});
			doc.body.appendChild(menu);
			const at = spec.at ?? { x: 0, y: 0 };
			const width = Math.max(spec.width ?? 0, menu.offsetWidth);
			menu.style.minWidth = spec.width ? `${spec.width}px` : "";
			menu.style.left = `${Math.max(8, Math.min(at.x, win.innerWidth - width - 8))}px`;
			menu.style.top = `${at.y}px`;
			menu.querySelector(".menu-item")?.focus();
			doc.addEventListener("pointerdown", away, true);
			doc.addEventListener("keydown", esc, true);
			menuOpen = close;
		});
	};
}
