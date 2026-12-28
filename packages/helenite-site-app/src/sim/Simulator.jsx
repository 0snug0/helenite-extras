// `<Simulator />`: a clickable, scripted stand-in for Helenite on the Demo page. Nothing talks to an agent, nothing is
// read or saved. The screen is the route (state.js); only the books' statuses live here, until "Start over".
import { useContext, useLayoutEffect, useRef, useState } from "preact/hooks";
import { button, chip, renderIcon } from "@helenite/ui-kit";
import { useFormat } from "../helenite/index.jsx";
import { DOCS, buildUrl } from "../extra/release.js";
import { SiteContext, linkButton } from "../site/sections.jsx";
import { drawApp } from "./app.js";
import { SimContext } from "./context.js";
import { BOOKS, ICONS } from "./data.js";
import { Draw } from "./Draw.jsx";
import { drawQueue, drawTicket } from "./queue.js";
import { BUILD, INTRO, drawSession } from "./session.js";
import { guideOf, nextOf, routeFor, screenOf } from "./state.js";
import { still, usePlayed } from "./usePlayed.js";
import { drawFileList, drawFiles, drawNote, drawRail } from "./vault.js";
import "./sim.css";

const FORMATS = { narrow: 0, wide: 640 };
const fresh = () => Object.fromEntries(BOOKS.map((b) => [b.id, b.status]));
const VIEWS = { files: drawFileList, queue: drawQueue, ticket: drawTicket, session: drawSession, app: drawApp };

export function Simulator() {
	const site = useContext(SiteContext);
	const { route, go } = useContext(SimContext);
	const [ref, format] = useFormat(FORMATS);
	const [statuses, setStatuses] = useState(fresh);
	const screen = screenOf(route);
	const narrow = format === "narrow";
	const goTo = (patch, options) => go(routeFor({ ...screen, ...patch }), options);
	const part = screen.open !== "session" || screen.stage !== "asked" ? "" : screen.design ? "build" : "intro";
	// The build ends on the app, in place of the step that played it, so Back returns to the designs.
	const played = usePlayed(part, part === "build" ? BUILD : INTRO, (name) => {
		if (name === "build") goTo({ stage: "built", open: "app" }, { replace: true });
	});
	const ctx = {
		screen, narrow, statuses, go: goTo, next: nextOf(screen), playing: played.playing, shown: played.shown,
		setStatus: (id, value) => setStatuses((s) => ({ ...s, [id]: value })),
		pick: (design) => goTo(still() ? { stage: "built", open: "app", design } : { design }),
		getHelenite: (el) => linkButton(el, buildUrl() ? { text: "Get Helenite", href: "/download" } : { text: "Read the docs", href: DOCS }, site),
	};
	const restart = () => {
		setStatuses(fresh());
		played.reset();
		go({});
	};
	const view = VIEWS[screen.open] ?? drawNote;
	// A new screen opens at its top; a redraw of the same one keeps its scroll.
	const main = useRef(null);
	useLayoutEffect(() => { main.current.firstChild.scrollTop = 0; }, [screen.open]);
	const key = [JSON.stringify(screen), JSON.stringify(statuses), narrow, played.playing, played.shown, site];
	const guide = guideOf(screen);
	return (
		<div class="hsim" ref={ref}>
			<Draw class="hsim-guide" deps={[guide.step, guide.text]} draw={(el) => {
				chip(el, `${guide.step} of 5`);
				const text = el.ownerDocument.createElement("b");
				text.textContent = guide.text;
				text.setAttribute("role", "status");
				el.appendChild(text);
				button(el, { icon: "rotate-ccw", label: "Start over", variant: "icon", onClick: restart }).el.title = "Start over";
			}} />
			<div class="hsim-window">
				<Draw class="hsim-rail" deps={key} draw={(el) => drawRail(el, ctx)} />
				<Draw class="hsim-files" deps={key} draw={(el) => drawFiles(el, ctx)} />
				<div class="hsim-pane" ref={main}>
					<Draw class="hsim-main" deps={key} draw={(el) => view(el, ctx)} />
				</div>
			</div>
			<Draw class="hsim-icons" aria-hidden="true" deps={[]} draw={(el) => {
				for (const name of ICONS) renderIcon(el.appendChild(el.ownerDocument.createElement("span")), name);
			}} />
		</div>
	);
}
