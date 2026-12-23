// The Helenite window around a screen: the tab strip, the ribbon, the side panel (the work queue's widget or the apps),
// the view's header with Back and Forward, and the count of agents running. Laid out as the app lays them out.
import { countBadge, listGroup, listRow } from "@helenite/ui-kit";
import { el, icon, itemsOf, mark } from "./dom.js";

const RIBBON = ["inbox", "workflow", "messages-square", "puzzle", "bot", "globe", "list-checks", "folder-search"];
const SIDE_TABS = [["queue", "list-checks"], ["apps", "layout-grid"], ["files", "folder"], ["recent", "clock"]];

function drawTabs(win, stage) {
	const strip = el(win, "div", "team-tabs");
	const side = el(strip, "div", "team-tabs-side");
	icon(side, "panel-left", "team-icon team-tabs-toggle");
	for (const [id, name] of SIDE_TABS) {
		const tab = icon(side, name, `team-icon team-side-tab${stage.side === id ? " is-active" : ""}`);
		if (id === "apps") mark(tab, "apps");
	}
	const tabs = el(strip, "div", "team-tabs-main");
	for (const tab of stage.tabs ?? []) {
		const node = el(tabs, "div", `team-tab${tab.id === stage.active ? " is-active" : ""}`);
		node.dataset.k = `tab-${tab.id}`;
		mark(node, `tab-${tab.id}`);
		icon(node, tab.icon);
		el(node, "span", "team-tab-title", tab.title);
		icon(node, "x", "team-icon team-tab-x");
	}
	icon(tabs, "plus", "team-icon team-tab-new");
	const end = el(strip, "div", "team-tabs-end");
	icon(end, "panel-bottom");
	icon(end, "panel-right");
}

function drawRibbon(win, stage) {
	const ribbon = el(win, "div", "team-ribbon");
	RIBBON.forEach((name, i) => {
		const item = icon(ribbon, name, "team-icon team-ribbon-item");
		if (name === "list-checks") mark(item, "queue");
		if (i === 0 && stage.waiting) countBadge(item, stage.waiting, { tone: "danger", overlay: true, label: "waiting" });
	});
	el(ribbon, "span", "team-ribbon-gap");
	icon(ribbon, "plus", "team-icon team-ribbon-item");
	icon(ribbon, "settings", "team-icon team-ribbon-item");
}

/** The work queue's widget: what needs you, what is working and what is up next. */
function drawQueueWidget(side, frame) {
	const tickets = itemsOf(frame, "ticket");
	const groups = [
		["Needs you", tickets.filter((t) => t.needs)],
		["Working", tickets.filter((t) => t.lane === "working" && !t.needs)],
		["Up next", tickets.filter((t) => t.lane === "next" && !t.needs)],
	];
	for (const [title, list] of groups) {
		const group = listGroup(side, { title, count: list.length });
		for (const t of list) {
			const tone = t.needs ? "warning" : t.cond?.tone;
			listRow(group.body, { title: t.title, icon: t.needs ? "bell-ring" : (t.cond?.icon ?? "circle-dashed"), iconTone: tone, spin: Boolean(t.cond?.spin) && !t.needs, meta: t.key });
		}
	}
}

function drawApps(side, frame) {
	// The app is in the vault once its initiative has landed.
	const built = itemsOf(frame, "ticket").some((t) => t.init && t.lane === "done");
	if (!built) return;
	mark(listRow(side, { title: "Trips", icon: "map", meta: "Apps/Trips" }), "app-trips");
}

function drawSide(win, frame) {
	const side = el(win, "div", "team-side");
	const head = el(side, "div", "team-side-head");
	icon(head, "arrow-left", "team-icon is-faint");
	icon(head, "arrow-right", "team-icon is-faint");
	el(head, "span", "team-side-title", frame.stage.side === "apps" ? "Apps" : "Work queue");
	icon(head, "ellipsis-vertical");
	const body = el(side, "div", "team-side-body");
	if (frame.stage.side === "apps") drawApps(body, frame);
	else drawQueueWidget(body, frame);
}

function drawViewHead(main, stage) {
	const head = el(main, "div", "team-viewhead");
	const back = icon(head, "arrow-left", `team-icon${stage.view === "initiative" ? "" : " is-faint"}`);
	mark(back, "back");
	icon(head, "arrow-right", "team-icon is-faint");
	icon(head, "rotate-cw");
	const address = el(head, "div", "team-address");
	icon(address, (stage.tabs ?? []).find((tab) => tab.id === stage.active)?.icon ?? "list-checks");
	el(address, "span", "", stage.address ?? "");
	icon(head, "star");
	icon(head, "ellipsis-vertical");
}

/**
 * Draws the window into `win` and returns where the screen and a dialog go: `{ view, overlay }`.
 * `frame.stage` is `{ view, tabs, active, address, side, running, waiting }`.
 */
export function drawShell(win, frame) {
	const stage = frame.stage ?? {};
	win.replaceChildren();
	drawTabs(win, stage);
	drawRibbon(win, stage);
	drawSide(win, frame);
	const main = el(win, "div", "team-main");
	drawViewHead(main, stage);
	const view = el(main, "div", `team-view is-${stage.view}`);
	if (stage.running) {
		const pill = el(win, "div", "team-running");
		icon(pill, "bot");
		el(pill, "span", "", `${stage.running} agent${stage.running === 1 ? "" : "s"} running`);
	}
	return { view, overlay: win };
}
