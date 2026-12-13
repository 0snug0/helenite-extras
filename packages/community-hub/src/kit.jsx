// The glue between Preact and @helenite/ui-kit: the parts are plain DOM functions, so a component draws them into a <Kit>
// from an effect and draws again when `deps` change.
import { useLayoutEffect, useRef } from "preact/hooks";

/** Draws parts into an element that adds no box of its own (`hel-contents`), so the `hel-page` around it spaces them. */
export function Kit({ draw, deps }) {
	const ref = useRef(null);
	useLayoutEffect(() => {
		const el = ref.current;
		el.replaceChildren();
		draw(el);
		return () => el.replaceChildren();
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
	return <div ref={ref} class="hel-contents" />;
}
