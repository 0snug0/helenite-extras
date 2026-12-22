// The simulator's screen as a pure function of the route, so the tab's Back and Forward (the browser's on the web) walk
// the walkthrough. Route keys: `stage` (start, asked, built), `open` (a note id, files, queue, ticket, session, app),
// `design` (list, shelf, board) and `more` (the requests asked for, joined with "."). Anything unknown falls back to
// the start. No DOM here.
import { BOOKS, DESIGNS, IDEAS, REQUESTS } from "./data.js";

export const SIM_KEYS = ["stage", "open", "design", "more"];

const NOTES = [IDEAS.id, ...BOOKS.map((b) => b.id)];
export const isNote = (open) => NOTES.includes(open);

/** The view a stage opens on when the route names none. */
const DEFAULT_OPEN = { start: IDEAS.id, asked: "session", built: "app" };

const opens = (stage, open) =>
	isNote(open) || open === "files" || open === "queue" || open === "session" ||
	(open === "ticket" && stage === "start") || (open === "app" && stage === "built");

export function screenOf(route = {}) {
	const design = DESIGNS.some((d) => d.id === route.design) ? route.design : "";
	let stage = route.stage === "asked" || route.stage === "built" ? route.stage : "start";
	if (stage === "built" && !design) stage = "asked";
	const open = opens(stage, route.open) ? route.open : DEFAULT_OPEN[stage];
	const asked = stage === "built" ? String(route.more ?? "").split(".") : [];
	// In the order they were asked for, each once.
	const more = [...new Set(asked)].filter((id) => REQUESTS.some((r) => r.id === id));
	return { stage, open, design: stage === "start" ? "" : design, more };
}

/** The route keys of a screen; what a screen shows anyway is left out. */
export function routeFor({ stage, open, design, more }) {
	const out = {};
	if (stage !== "start") out.stage = stage;
	if (open && open !== DEFAULT_OPEN[stage]) out.open = open;
	if (design && stage !== "start") out.design = design;
	if (more?.length && stage === "built") out.more = more.join(".");
	return out;
}

/** The line above the window: `{ step, text }`, step 1 to 5. */
export function guideOf({ stage, open, design }) {
	if (stage === "built") return { step: 5, text: open === "app" ? "Built. Change a status, or ask for more." : "Open the reading list" };
	if (stage === "asked") {
		if (design) return { step: 4, text: open === "session" ? "Building it" : "Open the session to watch it build" };
		return { step: 3, text: open === "session" ? "Pick a design" : "Open the session to pick a design" };
	}
	if (open === "ticket") return { step: 2, text: "The ticket is filled in for you. Start it." };
	if (open === "queue") return { step: 2, text: "Press New to file a ticket" };
	return { step: 1, text: "Open the work queue" };
}

/** The control to outline next: a key the drawing functions know, or "". */
export function nextOf({ stage, open, design, more }) {
	if (stage === "start") return open === "ticket" ? "start" : open === "queue" ? "new" : "queue";
	if (stage === "asked") return open !== "session" ? "session" : design ? "" : "pick";
	if (open !== "app") return "app";
	return REQUESTS.find((r) => !more.includes(r.id))?.id ?? "";
}
