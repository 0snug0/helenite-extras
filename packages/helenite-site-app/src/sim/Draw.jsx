// Draws plain DOM (the design system's parts) into an element, again when `deps` change. The control that had focus
// (its `data-key`) has it again after the redraw, so the keyboard keeps its place.
import { useLayoutEffect, useRef } from "preact/hooks";

export function Draw({ draw, deps, ...rest }) {
	const ref = useRef(null);
	useLayoutEffect(() => {
		const el = ref.current;
		const active = el.ownerDocument.activeElement;
		const key = el.contains(active) ? active.dataset.key : "";
		el.replaceChildren();
		draw(el);
		if (key) el.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
	return <div ref={ref} {...rest} />;
}
