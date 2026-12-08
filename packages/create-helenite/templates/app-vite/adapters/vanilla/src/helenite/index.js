// The vanilla adapter: defineApp(fn) where fn(root, { api, notes, page }) returns a cleanup, watchNotes for data,
// watchRoute / go for the screen shown, and watchFormat for the layout that fits the app's width.
import { createNotes, createRoute, select } from "./core.js";

export { FORMATS, watchFormat } from "@helenite/ui/format";

let current = null;

export function defineApp(fn) {
	return function mount(root, second) {
		const page = second && second.api ? second : null;
		const api = page ? page.api : second;
		const app = (current = { api, notes: createNotes(api), page, route: null });
		const wrap = (cleanup) => () => { app.route?.dispose(); if (typeof cleanup === "function") cleanup(); };
		const done = fn(root, app);
		return typeof done?.then === "function" ? done.then(wrap) : wrap(done);
	};
}

const route = () => (current.route ??= createRoute(current.api, current.page));

/**
 * Calls `cb(route)` now and whenever the screen changes (`go`, Back, Forward, a deep link); returns the unsubscribe.
 * Draw the screen from here, so the tab's Back and Forward buttons work.
 */
export function watchRoute(defaults, cb) {
	const r = route();
	const emit = (params) => cb({ ...defaults, ...params });
	const off = r.subscribe(emit);
	emit(r.get());
	return off;
}

/** Shows another screen, as a step the Back button returns from: `go({ tab: "all" })`. */
export const go = (params, opts) => route().go(params, opts);

/** Calls `cb({ notes, loading, error })` now and on every change; returns the unsubscribe. */
export function watchNotes(spec, cb) {
	const store = current.notes.query({ from: spec.from, where: spec.where });
	const emit = (s) => cb({ notes: select(s.notes, spec), loading: s.status === "loading", error: s.error, refresh: store.refresh });
	emit(store.get());
	return store.subscribe(emit);
}
