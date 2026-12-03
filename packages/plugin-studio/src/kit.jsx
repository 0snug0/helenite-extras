// The glue between Preact and @helenite/ui-kit (the design system's parts for vault apps, the same ones the Design System
// app shows). The parts are plain DOM functions (`card(parent, options)`), so a component draws them into a <Kit> from an
// effect, and draws again when `deps` change. Every control and box on screen is a part; the app's own markup is layout.
import { useCallback, useLayoutEffect, useRef, useState } from "preact/hooks";

/**
 * Draws parts into an element that adds no box of its own (the design system's `hel-contents`), so a card drawn here is
 * spaced by the `hel-page` around it. `draw(el)` runs after render and again when `deps` change; it may return a cleanup.
 */
export function Kit({ draw, deps }) {
	const ref = useRef(null);
	useLayoutEffect(() => {
		const el = ref.current;
		el.replaceChildren();
		const cleanup = draw(el);
		return () => { if (typeof cleanup === "function") cleanup(); el.replaceChildren(); };
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
	return <div ref={ref} class="hel-contents" />;
}

/**
 * A value kept in the page's store (api.store, its keys prefixed with the page id): `[value, set, loaded]`. An embed has
 * no store, so the value lives as long as the view.
 */
export function useStored(store, key, fallback) {
	const [state, setState] = useState({ value: fallback, loaded: !store });
	useLayoutEffect(() => {
		if (!store) return undefined;
		let on = true;
		Promise.resolve(store.get(key)).then(
			(v) => on && setState({ value: v ?? fallback, loaded: true }),
			() => on && setState((s) => ({ ...s, loaded: true })),
		);
		return () => { on = false; };
	}, [store, key]); // eslint-disable-line react-hooks/exhaustive-deps
	const set = useCallback((value) => {
		setState({ value, loaded: true });
		if (store) Promise.resolve(store.set(key, value)).catch(() => {});
	}, [store, key]);
	return [state.value, set, state.loaded];
}

/** The page's store: api.store with every key prefixed `<page>:` (the keys the hand-written app used), or null in an embed. */
export function pageStore(api, page) {
	if (api.view?.placement === "embed" || !api.store) return null;
	return { get: (k) => api.store.get(`${page}:${k}`), set: (k, v) => api.store.set(`${page}:${k}`, v) };
}
