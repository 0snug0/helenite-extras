// Part of the TV page: the open show is drawn in the page, in place of the list, not in a modal over the window. It is a
// route (route.js), so the tab's Back returns to the list (or from a release view to the season list); a modal would cover
// the tab's header and its Back. The list stays drawn but hidden, and its scroll position comes back when the show closes.
// createDetail(c) -> { drawModal(shows), redrawModal() }: draw.js calls drawModal(shows) at the end of every draw.

export function createDetail(c) {
	const { state, root } = c;
	let el = null, shows = [], saved = null;
	const doc = root.ownerDocument;
	// What scrolls depends on the layout (see shell.js): the shell's body when it is height-bound, else the document.
	const scrollers = () => [root.closest(".media-body"), doc.scrollingElement || doc.documentElement].filter(Boolean);

	function drawModal(list) {
		shows = list;
		const show = state.panel && list.find(s => s.key === state.panel.key);
		if (!show) {
			el?.remove(); el = null;
			root.classList.remove("dl-has-detail");
			if (saved) { const s = saved; saved = null; scrollers().forEach((x, i) => { x.scrollTop = s[i] ?? 0; }); }
			return;
		}
		const opening = !saved;
		if (opening) saved = scrollers().map(x => x.scrollTop);
		const typing = el?.querySelector(".dl-find-input") === doc.activeElement;
		const caret = typing ? doc.activeElement.selectionStart : null;
		root.classList.add("dl-has-detail");   // view.css hides the list beside the detail
		el?.remove();
		el = root.createDiv({ cls: "dl-detail" });
		const panel = c.releasePanel(show);
		if (panel) el.appendChild(panel);
		if (opening) scrollers().forEach(x => { x.scrollTop = 0; });
		const input = el.querySelector(".dl-find-input");
		if (input && (state.panel.findFocus || typing)) {
			input.focus();
			if (state.panel.findFocus) input.select(); else input.setSelectionRange(caret, caret);
			state.panel.findFocus = false;
		}
	}
	const redrawModal = () => drawModal(shows);

	// Ctrl/Cmd+F in a release view opens its search bar; Escape closes it.
	const onKey = e => {
		const p = state.panel;
		if (!p?.view) return;
		if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key || "").toLowerCase() === "f") {
			e.preventDefault(); e.stopPropagation();
			p.findOpen = true; p.findFocus = true;
			redrawModal();
		} else if (e.key === "Escape" && p.findOpen) {
			e.stopPropagation();
			p.findOpen = false; p.find = "";
			redrawModal();
		}
	};
	doc.addEventListener("keydown", onKey, true);
	c.component.register(() => { doc.removeEventListener("keydown", onKey, true); el?.remove(); el = null; root.classList.remove("dl-has-detail"); });
	return { drawModal, redrawModal };
}
