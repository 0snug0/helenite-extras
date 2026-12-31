// Dialogs on the web: the kit's `confirm`, `prompt`, `choose` and `form`. A native `<dialog>` holds the focus, closes on
// Escape and lies over the page; what is in it looks as in Helenite (the markup of ui.dialog and ui's drawFields, which
// this file cannot import). Everything an app says is drawn as text. Helenite's page around an app it serves uses it too.

/** The kit's dialogs: resolves with `{ action, values }`, the action null when it was dismissed. One at a time. */
export function modalOf(win) {
	const doc = win.document;
	let modalOpen = null;
	let labels = 0;
	const add = (parent, tag, className, text) => {
		const el = doc.createElement(tag);
		if (className) el.className = className;
		if (text !== undefined) el.textContent = String(text);
		parent.appendChild(el);
		return el;
	};

	/** Rows to pick from; answers how to read what is picked (a list for `multi`). */
	function choices(row, field, label) {
		const multi = field.kind === "multi";
		const picked = new Set(multi ? (field.value ?? []) : field.value === undefined ? [] : [field.value]);
		const list = add(row, "div", `hel-choice-list hel-modal-choices${multi ? " is-multi" : ""}`);
		list.setAttribute("role", "listbox");
		if (multi) list.setAttribute("aria-multiselectable", "true");
		if (label) list.setAttribute("aria-labelledby", label.id);
		const rows = (field.options ?? []).map((option) => {
			const el = add(list, "div", `hel-choice hel-modal-choice${option.disabled ? " is-disabled" : ""}`);
			el.setAttribute("role", "option");
			if (option.disabled) el.setAttribute("aria-disabled", "true");
			el.tabIndex = option.disabled ? -1 : 0;
			add(el, "span", `hel-choice-indicator is-${multi ? "check" : "radio"}`).setAttribute("aria-hidden", "true");
			const body = add(el, "div", "hel-choice-body");
			add(add(body, "div", "hel-choice-title"), "span", "hel-choice-text", option.label);
			if (option.detail) add(body, "div", "hel-choice-detail", option.detail);
			const pick = () => {
				if (option.disabled) return;
				if (!multi) picked.clear();
				if (multi && picked.has(option.value)) picked.delete(option.value);
				else picked.add(option.value);
				paint();
			};
			el.addEventListener("click", pick);
			el.addEventListener("keydown", (e) => {
				if (e.key !== " " && e.key !== "Enter") return;
				e.preventDefault();
				pick();
			});
			return { el, option };
		});
		const paint = () => rows.forEach(({ el, option }) => {
			el.classList.toggle("is-selected", picked.has(option.value));
			el.setAttribute("aria-selected", String(picked.has(option.value)));
		});
		paint();
		return () => (multi ? rows.map((r) => r.option.value).filter((v) => picked.has(v)) : [...picked][0] ?? "");
	}

	/** Draws one field; answers how to read it. */
	function draw(parent, field, submit) {
		const row = add(parent, "div", "hel-modal-field");
		row.dataset.field = field.id;
		if (field.kind === "checkbox") {
			const line = add(row, "label", "hel-modal-check");
			const box = add(line, "input", "");
			box.type = "checkbox";
			box.checked = field.value === true;
			add(line, "span", "", field.label);
			if (field.detail) add(row, "div", "hel-check-detail", field.detail);
			return () => box.checked;
		}
		const label = field.label ? add(row, "label", "hel-modal-label", field.label) : null;
		if (label) label.id = `web-modal-${++labels}`;
		if (field.kind === "choice" || field.kind === "multi") return choices(row, field, label);
		const input = add(row, field.kind === "select" ? "select" : "input", field.kind === "select" ? "hel-select is-framed" : "hel-input hel-modal-input");
		input.style.boxSizing = "border-box";
		if (label) input.setAttribute("aria-labelledby", label.id);
		if (field.kind === "select") {
			for (const option of field.options ?? []) add(input, "option", "", option.label).value = option.value;
			input.value = field.value ?? field.options?.[0]?.value ?? "";
		} else {
			input.type = "text";
			input.value = field.value ?? "";
			if (field.placeholder) input.placeholder = field.placeholder;
			input.addEventListener("keydown", (e) => {
				if (e.key !== "Enter" || e.isComposing) return;
				e.preventDefault();
				submit();
			});
		}
		return () => input.value;
	}

	return (spec) => {
		modalOpen?.(null);
		return new Promise((resolve, reject) => {
			const fields = spec.fields ?? [];
			// As in Helenite: a secret goes only into its own prompt, which the web does not have.
			if (fields.some((f) => f.secret)) return reject(Object.assign(new Error("Secrets are not available on the web."), { code: "secret-field" }));
			const box = add(doc.body, "dialog", "modal hel-modal web-modal");
			// Set one by one: a page may allow no style attribute.
			Object.assign(box.style, { position: "fixed", inset: "0", margin: "auto", boxSizing: "border-box", width: `min(${spec.width === "wide" ? 800 : 560}px, calc(100vw - 32px))`, height: "fit-content", minHeight: "0", maxWidth: "none", maxHeight: "calc(100dvh - 32px)", overflowY: "auto", background: "var(--modal-background)", color: "var(--text-normal)" });
			const title = add(box, "div", "modal-title", spec.title);
			title.id = `web-modal-${++labels}`;
			box.setAttribute("aria-labelledby", title.id);
			const content = add(box, "div", "modal-content");
			const body = add(content, "div", "hel-modal-body");
			for (const block of spec.body ?? []) {
				if (block.text !== undefined) add(body, "p", "hel-modal-message", block.text);
				else if (block.code !== undefined) add(add(body, "pre", ""), "code", "", block.code);
				else for (const list = add(body, "ul", ""), items = [...(block.list ?? [])]; items.length;) add(list, "li", "", items.shift());
			}
			const given = spec.actions ?? [];
			const actions = given.filter((a) => a.id !== "cancel");
			if (!actions.length) actions.push({ id: "ok", label: "OK", primary: true });
			const read = {};
			const close = (action) => {
				const values = action === null ? {} : Object.fromEntries(Object.entries(read).map(([id, get]) => [id, get()]));
				modalOpen = null;
				box.remove();
				resolve({ action, values });
			};
			const main = actions.find((a) => a.primary || a.danger) ?? actions.at(-1);
			for (const field of fields) read[field.id] = draw(body, field, () => close(main.id));
			const row = add(content, "div", "hel-modal-actions modal-button-container");
			const button = (text, className, action) => {
				const b = add(row, "button", `hel-button${className}`, text);
				b.type = "button";
				b.addEventListener("click", () => close(action));
			};
			button(given.find((a) => a.id === "cancel")?.label ?? "Cancel", "", null);
			for (const a of actions) button(a.label, a.danger ? " is-danger mod-warning" : a.primary ? " is-primary mod-cta" : "", a.id);
			box.addEventListener("cancel", (e) => {
				e.preventDefault();
				close(null);
			});
			// The page behind it: only a press that also began there, not the end of selecting text.
			box.addEventListener("pointerdown", (e) => {
				const at = box.getBoundingClientRect();
				if (e.target === box && (e.clientX < at.left || e.clientX > at.right || e.clientY < at.top || e.clientY > at.bottom)) close(null);
			});
			modalOpen = close;
			if (box.showModal) box.showModal();
			else box.setAttribute("open", "");
			(body.querySelector("input, select") ?? row.querySelector("button:last-child")).focus();
		});
	};
}
