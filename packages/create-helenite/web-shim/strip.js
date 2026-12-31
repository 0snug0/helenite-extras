// The strip above the app, for what stops it as a whole: no connection, signed out, no longer let in, data moved away.
// It is `ui.callout` with its action, as markup: the shim cannot import the design system. test/web-shim.test.mjs compares
// the two. helenite.css (WEB_BASE in assets.mjs) gives it room of its own while it is there, with the app scrolling below.

/** `show({ text, action?: { text, run } })` puts it up or changes it, `show(null)` takes it away. The place scrolled to is kept. */
export function stripOf(win) {
	const doc = win.document;
	let el = null;
	/** Runs `change`, which moves the scrolling from the page to `#app` or back, and puts the place back. */
	const keepPlace = (change) => {
		const app = doc.getElementById("app");
		const page = doc.scrollingElement;
		const from = el ? app : page;
		const at = [from?.scrollLeft ?? 0, from?.scrollTop ?? 0];
		change();
		const to = el ? app : page;
		if (to) [to.scrollLeft, to.scrollTop] = at;
	};
	const make = (tag, className) => Object.assign(doc.createElement(tag), { className });
	return {
		show(what) {
			if (!what) {
				if (el) keepPlace(() => { el.remove(); el = null; });
				return;
			}
			if (!el) keepPlace(() => {
				el = make("div", "hel-callout callout is-warning");
				el.setAttribute("aria-live", "polite");
				el.dataset.callout = "warning";
				el.id = "helenite-strip";
				doc.body.prepend(el);
			});
			const text = make("div", "hel-callout-text");
			text.textContent = what.text;
			el.replaceChildren(text);
			if (!what.action) return;
			const button = make("button", "hel-button hel-callout-action");
			button.type = "button";
			const label = make("span", "hel-button-text");
			label.textContent = what.action.text;
			button.append(label);
			button.addEventListener("click", async () => {
				button.disabled = true;
				try { await what.action.run(); } finally { button.disabled = false; }
			});
			el.append(button);
		},
	};
}
