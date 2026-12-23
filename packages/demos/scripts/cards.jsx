// What the recorder films around a demo that has a title: a flat marker (the recorder cuts the video where it ends),
// the title card, the demo in its frame, then the end card, where the logo builds itself. The times of the title card,
// each step and the end card are left on `window.demoTimes`, in ms from the title card's start, for the sound.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import logoDark from "../../../docs/brand/helenite-logo-dark.svg";
import logo from "../../../docs/brand/helenite-logo.svg";
import { Demo } from "../src/index.js";
import { Stage } from "./team/Stage.jsx";

const MARKER_MS = 3000; // Filming can start a second or two after the page shows.
const TITLE_MS = 2000;
const END_MS = 2500;
const NEXT = { marker: ["title", MARKER_MS], title: ["demo", TITLE_MS], end: ["done", END_MS] };

const Logo = ({ class: name }) => (
	<div class={name} dangerouslySetInnerHTML={{ __html: matchMedia("(prefers-color-scheme: dark)").matches ? logoDark : logo }} />
);

export function Video({ demo }) {
	const [phase, setPhase] = useState("marker");
	const stage = useRef(null);
	const times = useRef({ start: 0, steps: [], end: 0 });
	const since = () => performance.now() - times.current.start;

	useLayoutEffect(() => {
		const note = () => {
			const step = stage.current.querySelector("[data-step]")?.dataset.step;
			if (step !== undefined) times.current.steps[step] ??= since();
		};
		const watch = new MutationObserver(note);
		watch.observe(stage.current, { subtree: true, childList: true, attributeFilter: ["data-step"] });
		return () => watch.disconnect();
	}, []);

	useEffect(() => {
		if (phase === "title") requestAnimationFrame(() => { times.current.start = performance.now(); });
		if (phase === "done") {
			window.demoTimes = { steps: times.current.steps, end: times.current.end };
			document.body.dataset.done = "true";
		}
		if (!NEXT[phase]) return undefined;
		const [next, ms] = NEXT[phase];
		let timer;
		const wait = () => { timer = setTimeout(() => setPhase(next), ms); };
		// The marker's time starts once it is painted: a page slow to show would otherwise be filmed without it.
		if (phase === "marker") requestAnimationFrame(() => requestAnimationFrame(wait));
		else wait();
		return () => clearTimeout(timer);
	}, [phase]);

	const end = () => {
		times.current.end = since();
		setPhase("end");
	};
	return (
		<div class="video" ref={stage}>
			{phase === "marker" ? <div class="video-marker" /> : null}
			{phase === "title" ? (
				<div class="video-card">
					<Logo class="video-mark" />
					<h1>{demo.title}</h1>
					<p>{demo.subtitle}</p>
				</div>
			) : null}
			{phase === "demo" && demo.stage ? <Stage demo={demo} onEnd={end} /> : null}
			{phase === "demo" && !demo.stage ? <Demo name={demo.name} loop={false} controls={false} onEnd={end} /> : null}
			{phase === "end" || phase === "done" ? (
				<div class="video-card is-end">
					<Logo class="video-logo" />
					<p>Your notes, your apps</p>
				</div>
			) : null}
		</div>
	);
}
