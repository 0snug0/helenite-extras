// Shell router: which page is current. Back and Forward are the tab's (the shell reports each page with api.view.page). Pure state; shell.js owns the DOM and view.js only lists the pages.
// Page loaders are `() => Promise<{ default: PageMount }>`; an unknown page id falls back to the first page listed.

export function createRouter({ pages, initial, onChange }) {
	const first = Object.keys(pages)[0];
	const known = id => (typeof id === "string" && Object.prototype.hasOwnProperty.call(pages, id) ? id : first);
	let state = { page: known(initial && initial.page), params: { ...((initial && initial.params) || {}) } };
	const emit = () => { if (onChange) onChange({ page: state.page, params: state.params }); };
	return {
		go(page, params) {
			const next = { page: known(page), params: { ...(params || {}) } };
			state = next;
			emit();
		},
		current: () => ({ page: state.page, params: state.params }),
	};
}
