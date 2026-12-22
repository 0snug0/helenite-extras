// The agent session: scripted lines, the three designs to pick from, and what was asked afterwards.
import { button, card, chat, emptyState } from "@helenite/ui-kit";
import { drawBooks } from "./books.js";
import { BOOKS, DESIGNS, REQUESTS } from "./data.js";
import { el, mark, viewTabs } from "./dom.js";

/** How long each scripted line takes to show, in ms: before the designs, and while it builds. */
export const INTRO = [600, 900, 900];
export const BUILD = [900, 900, 900, 900];

const titleOf = (design) => DESIGNS.find((d) => d.id === design).title;

function say(talk, text, side = "start") {
	const message = talk.message(side === "end" ? { side } : { author: "Agent", icon: "bot" });
	message.body.textContent = text;
}

function drawPicks(parent, ctx) {
	const picks = el(parent, "div", "hsim-picks");
	const statuses = Object.fromEntries(BOOKS.map((b) => [b.id, b.status]));
	DESIGNS.forEach((design, i) => {
		const c = card(picks, { title: design.title, compact: true });
		const preview = el(c.body, "div", "hsim-preview");
		preview.inert = true;
		preview.setAttribute("aria-hidden", "true");
		drawBooks(preview, design.id, { statuses, preview: true });
		const pick = button(c.footer, { text: "Pick", label: `Pick ${design.title}`, variant: i === 0 ? "primary" : "default", onClick: () => ctx.pick(design.id) });
		mark(pick.el, ctx, `pick-${design.id}`, i === 0 ? "pick" : "");
	});
}

export function drawSession(parent, ctx) {
	const { stage, design, more } = ctx.screen;
	viewTabs(parent, ctx, stage === "built" ? [["session", "Session"], ["app", "Reading list"]] : [["session", "Session"]]);
	if (stage === "start") return void emptyState(parent, "Start a ticket in the work queue.");
	// The line reached: everything, unless this part of the script is playing.
	const upTo = (part) => (ctx.playing === part ? ctx.shown : Infinity);
	const intro = upTo("intro");
	const talk = chat(parent);
	talk.system("Read 3 notes in Books/", { icon: "folder-search" });
	if (intro >= 1) say(talk, "Here are three designs. Which one should I build?");
	if (!design) {
		if (intro >= 2) drawPicks(parent, ctx);
		return;
	}
	const build = upTo("build");
	say(talk, titleOf(design), "end");
	if (build >= 1) say(talk, `Building the ${titleOf(design).toLowerCase()} view.`);
	if (build >= 2) talk.system("Created Apps/Reading list", { icon: "circle-check" });
	if (build >= 3) talk.system("Checked and merged", { icon: "git-merge" });
	for (const id of more) {
		const request = REQUESTS.find((r) => r.id === id);
		say(talk, request.ask, "end");
		say(talk, request.reply);
	}
}
