// The glue between Preact and @helenite/ui-kit. The kit's parts are plain DOM functions (`button(parent, options)`), so
// a component draws them into a <Kit> element from an effect, and draws again when `deps` change. Every control the app
// shows is a kit part; the app's own markup is layout only.
import { useLayoutEffect, useRef } from "preact/hooks";

/** Draws kit parts into a div: `draw(el)` runs before paint and again when `deps` change; it may return a cleanup. */
export function Kit({ draw, deps, class: cls, label }) {
	const ref = useRef(null);
	useLayoutEffect(() => {
		const el = ref.current;
		el.replaceChildren();
		const cleanup = draw(el);
		return () => {
			if (typeof cleanup === "function") cleanup();
			el.replaceChildren();
		};
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
	return <div ref={ref} class={cls} aria-label={label} />;
}

/** A ref that always holds the latest `value`: a part drawn once calls back through it and never sees stale props. */
export function useLatest(value) {
	const ref = useRef(value);
	ref.current = value;
	return ref;
}
