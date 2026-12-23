// The stage: one video's story played in a whole Helenite window, at the size it is filmed (1280 by 720), with a
// pointer that shows what the person does. A large caption sits over the window, and clear backdrop surrounds it. It is the recorder's, not a page's: it
// plays once, with no controls.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { frameAt } from "../../src/frame.js";
import { createPlayer } from "../../src/player.js";
import { drawAllow, drawApp } from "./app.js";
import { drawBoard } from "./board.js";
import { cameraOn, measure, pointAt, slide } from "./motion.js";
import { drawShell } from "./shell.js";
import { drawChat, drawDoc, drawWizard } from "./session.js";
import { drawInitiative, drawQuestion } from "./ticket.js";
import "./stage.css";

const DIALOGS = { question: drawQuestion, allow: drawAllow };
const VIEWS = { chat: drawChat, wizard: drawWizard, doc: drawDoc, initiative: drawInitiative, app: drawApp };

/** Draws `frame` into the window. Returns the keys of what this step brought in. */
export function drawStage(win, demo, frame, before) {
	const { view, overlay } = drawShell(win, frame);
	const stage = frame.stage ?? {};
	if (VIEWS[stage.view]) VIEWS[stage.view](view, frame);
	else drawBoard(view, frame, demo.lanes);
	for (const item of frame.items) DIALOGS[item.kind]?.(overlay, item);
	const fresh = new Set(frame.added);
	for (const node of win.querySelectorAll("[data-k]")) if (fresh.has(node.dataset.k)) node.classList.add("team-in");
	if (before && (before.stage?.view !== stage.view || before.stage?.side !== stage.side)) {
		(before.stage?.view !== stage.view ? view : win.querySelector(".team-side-body"))?.classList.add("team-in");
	}
	return fresh;
}

/** `at`: show that one step and stay there, to look at a moment while changing the story. */
export function Stage({ demo, onEnd, at }) {
	const win = useRef(null);
	const cam = useRef(null);
	const pointer = useRef(null);
	const ended = useRef(onEnd);
	ended.current = onEnd;
	const [index, setIndex] = useState(at ?? 0);

	useLayoutEffect(() => {
		if (at !== undefined) return undefined;
		const player = createPlayer({ steps: demo.steps, loop: false, onChange: (s) => setIndex(s.index), onEnd: () => ended.current?.() });
		return () => player.destroy();
	}, [demo, at]);

	const frame = useMemo(() => frameAt(demo, index), [demo, index]);
	useLayoutEffect(() => {
		const step = demo.steps[index];
		const places = measure(win.current);
		const fresh = drawStage(win.current, demo, frame, index > 0 ? frameAt(demo, index - 1) : null);
		slide(win.current, places, fresh);
		const tip = pointAt(win.current, frame.stage?.pointer);
		const dot = pointer.current;
		dot.style.transform = `translate(${tip.x.toFixed(1)}px, ${tip.y.toFixed(1)}px)`;
		// A press is seen where the pointer is before it moves on.
		dot.classList.toggle("is-late", Boolean(step.click));
		if (step.click) {
			dot.classList.remove("is-click");
			void dot.offsetWidth;
			dot.classList.add("is-click");
		}
		cam.current.style.transform = cameraOn(win.current, frame.stage?.zoom?.to, frame.stage?.zoom?.scale);
	}, [demo, frame, index]);

	return (
		<figure class="team-stage" aria-label={demo.label} data-demo={demo.name} data-step={index}>
			<figcaption class="team-caption"><span key={frame.caption} class="team-caption-text">{frame.caption}</span></figcaption>
			<div class="team-frame" aria-hidden="true" inert>
				<div class="team-cam" ref={cam}>
					<div class="team-win" ref={win} />
					<div class="team-pointer" ref={pointer}><span class="team-pointer-ring" /><span class="team-pointer-arrow" /></div>
				</div>
			</div>
		</figure>
	);
}
