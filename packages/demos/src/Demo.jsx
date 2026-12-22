// <Demo name="write|agent|queue|build|theme|widget|plugin|webapp|recipes|activities|groceries|mobile" />: one product demo, playing in a loop. It stops while it is off screen or its
// tab is hidden, has a play/pause button, and under reduced motion shows its last frame, paused. Everything is drawn
// from design-system parts and theme variables (scene.js, demos.css): no images, no video.
import { button, emptyState } from "@helenite/ui-kit";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { DEMOS } from "./demos/index.js";
import { frameAt } from "./frame.js";
import { createPlayer } from "./player.js";
import { PANEL_KINDS } from "./scene-panels.js";
import { WEB_KINDS } from "./scene-web.js";
import { drawBody, drawRail, isNarrow } from "./scene.js";
import "./demos.css";
import "./demos-panels.css";
import "./demos-web.css";

const KINDS = { ...PANEL_KINDS, ...WEB_KINDS };

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * `loop` (default true): start again after the last step. `autoplay` (default true). `controls` (default true): the
 * play/pause button; a recording goes without. `onEnd`: the last step of a demo that does not loop was shown.
 */
export function Demo({ name, ...rest }) {
	const demo = Object.hasOwn(DEMOS, name) ? DEMOS[name] : null;
	return demo ? <Playing key={name} demo={demo} {...rest} /> : <Missing name={name} />;
}

function Missing({ name }) {
	const ref = useRef(null);
	useLayoutEffect(() => {
		ref.current.replaceChildren();
		emptyState(ref.current, `There is no demo named "${name}".`, { variant: "inline" });
	}, [name]);
	return <div class="hel-contents" ref={ref} />;
}

function Playing({ demo, loop = true, autoplay = true, controls = true, onEnd }) {
	const root = useRef(null);
	const rail = useRef(null);
	const body = useRef(null);
	const control = useRef(null);
	const player = useRef(null);
	const ended = useRef(onEnd);
	ended.current = onEnd;
	const [state, setState] = useState(() => {
		const reduced = reducedMotion();
		return { index: reduced ? demo.steps.length - 1 : 0, paused: reduced || !autoplay, playing: false };
	});

	useLayoutEffect(() => {
		const doc = root.current.ownerDocument;
		const made = createPlayer({ steps: demo.steps, loop, index: state.index, paused: state.paused, onChange: setState, onEnd: () => ended.current?.() });
		player.current = made;
		const seen = () => made.hold("hidden", doc.visibilityState === "hidden");
		seen();
		doc.addEventListener("visibilitychange", seen);
		const watch = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => made.hold("offscreen", !entries.at(-1).isIntersecting)) : null;
		watch?.observe(root.current);
		setState({ index: made.index, paused: made.paused, playing: made.playing });
		return () => {
			doc.removeEventListener("visibilitychange", seen);
			watch?.disconnect();
			made.destroy();
		};
	}, [demo, loop]); // eslint-disable-line react-hooks/exhaustive-deps

	// A frame is drawn for the window's width (the queue is a board or a list), so it is drawn again when a resize
	// takes the window across that width: a paused demo has no next step to do it.
	const [narrow, setNarrow] = useState(false);
	useLayoutEffect(() => {
		setNarrow(isNarrow(body.current));
		if (typeof ResizeObserver !== "function") return undefined;
		const sized = new ResizeObserver(() => setNarrow(isNarrow(body.current)));
		sized.observe(body.current);
		return () => sized.disconnect();
	}, []);

	const frame = useMemo(() => frameAt(demo, state.index), [demo, state.index]);
	useLayoutEffect(() => {
		drawRail(rail.current, frame.rail);
		drawBody(body.current, frame, KINDS);
		// A demo with `accentOn` keeps a step's accent to that item; otherwise it colours the whole window.
		const only = demo.accentOn && body.current.querySelector(`[data-item="${demo.accentOn}"]`);
		if (only && frame.accent) only.dataset.accent = frame.accent;
	}, [frame, narrow]);

	// The button is the design system's; drawn again when its icon changes, keeping the keyboard's place on it.
	useLayoutEffect(() => {
		const host = control.current;
		if (!host) return;
		const focused = host.contains(host.ownerDocument.activeElement);
		host.replaceChildren();
		const drawn = button(host, { variant: "icon", icon: state.paused ? "play" : "pause", label: state.paused ? "Play demo" : "Pause demo", onClick: () => player.current?.toggle() });
		if (focused) drawn.el.focus();
	}, [state.paused, controls]);

	return (
		<figure class="product-demo" ref={root} aria-label={demo.label} data-demo={demo.name} data-step={state.index} data-narrow={frame.narrow ? "true" : undefined} data-state={state.playing ? "playing" : "stopped"}>
			<div class="product-demo-win" data-accent={demo.accentOn ? undefined : frame.accent || undefined} aria-hidden="true" inert>
				<div class="product-demo-rail" ref={rail} />
				<div class="product-demo-body" ref={body} />
			</div>
			<figcaption class="product-demo-foot">
				<span class="product-demo-caption">{frame.caption}</span>
				{controls ? <span class="hel-contents" ref={control} /> : null}
			</figcaption>
		</figure>
	);
}
