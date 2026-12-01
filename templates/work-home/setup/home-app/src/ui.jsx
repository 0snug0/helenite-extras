// The glue between Preact and the UI kit. The kit's parts are plain DOM functions (`button(parent, options)`), so a page
// draws them into a <Kit> element from an effect, and redraws when `deps` change. Every control the app shows is a kit
// part; the only markup of the app's own is layout and the review's text.
import { createContext } from "preact";
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { button, notice } from "./ui-kit.js";
import { sendRequest } from "./lib/requests.js";

/** Draws kit parts into a div: `draw(el)` runs after render and again when `deps` change; it may return a cleanup. */
export function Kit({ draw, deps, class: cls }) {
	const ref = useRef(null);
	useLayoutEffect(() => {
		const el = ref.current;
		el.replaceChildren();
		const cleanup = draw(el);
		return () => { if (typeof cleanup === "function") cleanup(); el.replaceChildren(); };
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
	return <div ref={ref} class={cls} />;
}

/** A button that shows a busy state while its request runs. */
export function actionButton(parent, { text, busyText, busy, variant, icon, label, onClick }) {
	const b = button(parent, { text: busy ? busyText ?? (text ? `${text}…` : undefined) : text, variant, icon, label, onClick });
	if (busy) { b.setBusy(true); b.setDisabled(true); }
	return b;
}

/** A link to a note in running text: opens it with api.workspace.openNote (no href, so the frame never navigates). */
export function NoteLink({ api, path, children }) {
	const open = (e) => { e.preventDefault(); api.workspace.openNote(path); };
	const key = (e) => { if (e.key === "Enter" || e.key === " ") open(e); };
	return <a class="home-link" role="link" tabIndex={0} title={path} onClick={open} onKeyDown={key}>{children}</a>;
}

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

/** A value in api.store: `[value, set]`. `set` writes through and updates at once. */
export function useStored(api, key, fallback) {
	const [value, setValue] = useState(fallback);
	useEffect(() => {
		let on = true;
		Promise.resolve(api.store.get(key)).then((v) => { if (on && v !== undefined && v !== null) setValue(v); }, () => {});
		return () => { on = false; };
	}, [api, key]);
	const set = useCallback((next) => { setValue(next); Promise.resolve(api.store.set(key, next)).catch(() => notice(`Could not save ${key}`)); }, [api, key]);
	return [value, set];
}

/**
 * Requests to the bridge, with a busy flag per key: `run(key, action, args, { label, done })`. A missing bridge sets
 * `bridgeDown`, which the app shows as a banner with `help`.
 */
export function useRequests(api, folder, help) {
	const [busy, setBusy] = useState(() => new Set());
	const [bridgeDown, setBridgeDown] = useState(false);
	const mark = (key, on) => setBusy((prev) => { const next = new Set(prev); if (on) next.add(key); else next.delete(key); return next; });
	const run = useCallback(async (key, action, args, { label = action, done } = {}) => {
		if (busy.has(key)) return;
		mark(key, true);
		try {
			const output = await sendRequest(api, action, args, { folder });
			setBridgeDown(false);
			await done?.(output);
		} catch (e) {
			if (e?.code === "bridge-missing") {
				setBridgeDown(true);
				notice(`Work Bridge isn't running. ${help}`, { kind: "error" });
			} else notice(`${label} failed: ${e?.message ?? e}`, { kind: "error" });
		} finally {
			mark(key, false);
		}
	}, [api, folder, help, busy]);
	return { busy, run, bridgeDown, dismissBridge: () => setBridgeDown(false) };
}
