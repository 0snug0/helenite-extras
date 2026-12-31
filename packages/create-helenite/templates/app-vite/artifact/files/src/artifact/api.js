// The `api` the screens get inside the artifact: the web shim's, with the artifact's store as the database. A published
// artifact has no address of its own, so the screens' history is kept without one.
import { webApi } from "../web/web.js";
import { artifactDb } from "./db.js";

/** `api.view` over history entries that carry the screen's route, so the browser's Back and Forward walk the screens. */
function viewOf(win) {
	let params = win.history?.state?.helenite ?? {};
	return {
		get params() { return params; },
		placement: "tab",
		web: true,
		page(next, { replace = false } = {}) {
			params = next;
			try { win.history[replace ? "replaceState" : "pushState"]({ helenite: next }, ""); }
			catch { /* a frame with no history: the screens still change */ }
		},
		onNavigate(cb) {
			const on = (e) => { params = e.state?.helenite ?? {}; cb(params); };
			win.addEventListener("popstate", on);
			return () => win.removeEventListener("popstate", on);
		},
		onPlacement: () => () => {},
	};
}

/** What the app keeps between visits (`api.store`): in this browser, or for this visit only where that is refused. */
function storeOf(win) {
	const kept = new Map();
	const all = () => { try { return JSON.parse(win.localStorage.getItem("helenite-store") ?? "{}"); } catch { return Object.fromEntries(kept); } };
	const save = (values) => { try { win.localStorage.setItem("helenite-store", JSON.stringify(values)); } catch { /* kept in `kept` */ } };
	return {
		get: async (k) => (kept.has(k) ? kept.get(k) : all()[k]),
		set: async (k, v) => { kept.set(k, v); save({ ...all(), [k]: v }); },
		delete: async (k) => { kept.delete(k); const values = all(); delete values[k]; save(values); },
		all: async () => ({ ...all(), ...Object.fromEntries(kept) }),
	};
}

export function artifactApi(win = window) {
	const api = webApi({ win, config: { id: "artifact", pages: [] } });
	return { ...api, db: artifactDb(win), view: viewOf(win), store: storeOf(win) };
}
