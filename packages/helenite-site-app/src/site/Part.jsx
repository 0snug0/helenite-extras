// The glue between Preact and @helenite/ui-kit. The kit's parts are plain DOM functions (`card(parent, options)`), so a
// component draws one into an element from an effect. <Part> also hands the component's children to the part: `draw`
// returns the element they go into (a card's body, a callout's text), and Preact renders them there through a portal,
// so links and components inside keep the app's context.
import { createPortal } from "preact/compat";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

/**
 * Draws a part into an element that adds no box of its own (the design system's `hel-contents`). `draw(el)` runs after
 * render and again when `deps` change; it returns the element to put `children` in (or nothing), and may return
 * `{ slot, cleanup }` instead.
 */
export function Part({ draw, deps = [], children }) {
	const ref = useRef(null);
	const [slot, setSlot] = useState(null);
	useLayoutEffect(() => {
		const el = ref.current;
		el.replaceChildren();
		const out = draw(el);
		const target = out instanceof HTMLElement ? out : out?.slot ?? null;
		setSlot(target);
		return () => {
			if (typeof out?.cleanup === "function") out.cleanup();
			setSlot(null);
			el.replaceChildren();
		};
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
	return (
		<div ref={ref} class="hel-contents">
			{slot && children != null ? createPortal(children, slot) : null}
		</div>
	);
}
