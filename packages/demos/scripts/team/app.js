// The app the agents built, open as a tab: one trip, a day's stops with the drive between them, the packing list and
// the budget. It shows what the person decided: day cards, drive times, and a budget per trip. At the end one panel is
// changed by asking: a right-click's menu opens on the Budget card, and the card comes back as a pie chart.
import { badge, button, card, checkList, listRow, meter, segmented } from "@helenite/ui-kit";
import { el, icon, mark } from "./dom.js";

const STOPS = [["Leave home", "9 am", "2h 10m drive"], ["Lunch at the farm shop", "11:30", "40m drive"], ["Check in, cabin 4", "3 pm", null]];
const PACK = [["pegs", "Tent pegs"], ["swim", "Swimsuits"], ["sun", "Sun cream"], ["torch", "Torch"], ["games", "Board games"]];

/** First open: the app asks for the notes it reads and changes. Only the person can allow it. */
export function drawAllow(overlay, item) {
	const scrim = el(overlay, "div", "team-scrim");
	scrim.dataset.k = item.id;
	const box = el(scrim, "div", "team-modal is-allow");
	el(box, "div", "team-modal-title", "Allow Trips?");
	el(box, "div", "", "Trips asks to read and change the notes in Trips/.");
	const foot = el(box, "div", "team-modal-foot");
	button(foot, { text: "Not now" });
	mark(button(foot, { text: "Allow", variant: "primary" }).el, "allow");
}

export function drawApp(view, frame) {
	const app = frame.items.find((item) => item.kind === "app");
	if (!app) return;
	const head = el(view, "div", "team-app-head");
	el(head, "span", "team-app-title", "Lake weekend");
	el(head, "span", "team-muted", "14 to 16 June · 4 people");
	el(head, "span", "team-grow");
	segmented(head, { ariaLabel: "Day", value: "Fri", onChange() {}, options: ["Fri", "Sat", "Sun"].map((d) => ({ value: d, text: d })) });
	const cols = el(view, "div", "team-app-cols");
	const day = card(el(cols, "div", "team-app-col"), { title: "Friday", icon: "calendar-days" });
	for (const [what, when, drive] of STOPS) {
		const row = el(day.body, "div", "team-stop");
		el(row, "span", "", what);
		el(row, "span", "team-muted", when);
		if (drive) {
			const leg = el(day.body, "div", "team-drive");
			icon(leg, "car");
			el(leg, "span", "", drive);
		}
	}
	const next = card(day.el.parentElement, { title: "Next trips", icon: "map" });
	listRow(next.body, { title: "Grandma's by the sea", icon: "calendar-days", meta: "2 to 5 August", status: { text: "Planned", tone: "accent" } });
	listRow(next.body, { title: "City weekend", icon: "calendar-days", meta: "10 to 11 October", status: { text: "Idea" } });
	const side = el(cols, "div", "team-app-col");
	const pack = card(side, { title: "Packing", icon: "backpack" });
	badge(pack.head, `${app.packed.length} / ${PACK.length}`, app.packed.length === PACK.length ? "success" : "default");
	const list = checkList(pack.body, { label: "Packing", value: app.packed, options: PACK.map(([value, text]) => ({ value, text })) });
	for (const box of list.el.querySelectorAll("input")) mark(box.closest(".hel-check"), box.dataset.value);
	const budget = card(side, { title: "Budget", icon: "wallet" });
	mark(budget.el, "budget");
	if (app.budget === "pie") drawPie(budget.body);
	else meter(budget.body, { layout: "stacked", label: "This trip", text: "$420 of $600", value: 70, tone: "accent" });
	if (frame.items.some((item) => item.kind === "menu")) drawMenu(budget.el);
}

const SPENT = [["Stay", 240, "accent"], ["Food", 110, "orange"], ["Fuel", 70, "blue"], ["Left", 180, "left"]];
const TOTAL = 600;
const SVG = "http://www.w3.org/2000/svg";

/** The budget as a pie: one slice per kind of spending and one for what is left, with the amounts beside it. */
function drawPie(parent) {
	const wrap = el(parent, "div", "team-pie");
	const svg = document.createElementNS(SVG, "svg");
	svg.setAttribute("viewBox", "-50 -50 100 100");
	svg.setAttribute("class", "team-pie-chart");
	wrap.appendChild(svg);
	const point = (share) => `${(48 * Math.sin(share * 2 * Math.PI)).toFixed(2)} ${(-48 * Math.cos(share * 2 * Math.PI)).toFixed(2)}`;
	const legend = el(wrap, "div", "team-pie-legend");
	let from = 0;
	for (const [name, amount, tone] of SPENT) {
		const to = from + amount / TOTAL;
		const slice = document.createElementNS(SVG, "path");
		slice.setAttribute("d", `M0 0 L${point(from)} A48 48 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)} Z`);
		slice.setAttribute("class", `team-pie-slice is-${tone}`);
		svg.appendChild(slice);
		from = to;
		const row = el(legend, "div", "team-pie-row");
		el(row, "span", `team-pie-dot is-${tone}`);
		el(row, "span", "", name);
		el(row, "span", "team-muted", `$${amount}`);
	}
	el(legend, "div", "team-pie-total", "$420 of $600");
}

/** The menu a right-click opens in a running app: the editing items, then Helenite's own two. */
function drawMenu(anchor) {
	const menu = el(anchor, "div", "menu team-menu");
	menu.dataset.k = "menu";
	for (const [text, name, id] of [["Copy", "copy"], ["Select all", "text-select"], null, ["New ticket about this", "ticket-plus"], ["Start a session about this", "message-square-plus", "menu-session"]].map((row) => row ?? [])) {
		if (!text) {
			el(menu, "div", "menu-separator");
			continue;
		}
		const row = el(menu, "div", "menu-item");
		icon(row, name);
		el(row, "span", "", text);
		if (id) mark(row, id);
	}
}
