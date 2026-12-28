// The built app: the chosen design, the ready-made requests and Get Helenite (the docs until there is a public build).
import { drawBooks } from "./books.js";
import { REQUESTS } from "./data.js";
import { action, el, viewTabs } from "./dom.js";

export function drawApp(parent, ctx) {
	const { design, more } = ctx.screen;
	viewTabs(parent, ctx, [["session", "Session"], ["app", "Reading list"]]);
	drawBooks(el(parent, "div", "hsim-app"), design, { statuses: ctx.statuses, more, narrow: ctx.narrow, onStatus: ctx.setStatus });
	const row = el(parent, "div", "hsim-requests");
	for (const request of REQUESTS) {
		if (more.includes(request.id)) continue;
		action(row, ctx, request.id, { text: request.ask, onClick: () => ctx.go({ more: [...more, request.id] }) });
	}
	ctx.getHelenite(el(row, "div", "hsim-get"));
}
