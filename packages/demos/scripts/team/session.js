// An agent session in Helenite, as the helenite-idea skill really runs one: the line typed to the agent, its short
// wizard (in a tab of its own), the design note it writes with drawings, and the review card that asks for approval.
import { badge, button, card, chat, chip, choiceList, keyValue, listRow, segmented } from "@helenite/ui-kit";
import { el, itemOf, keyed, mark } from "./dom.js";

const caret = (node, item) => { if (item.typing) node.classList.add("product-demo-typing"); };

/** The session's tab: what was said, the cards the agent asks with, and the box to type in. */
export function drawChat(view, frame) {
	const said = el(view, "div", "team-chat");
	let talk = null;
	for (const item of frame.items) {
		if (item.kind === "message") {
			const message = (talk ??= chat(said)).message({ side: item.side, author: item.author, icon: item.icon });
			el(message.body, "span", "", item.text);
			keyed(message.el, item.id);
		} else if (item.kind === "system") keyed((talk ??= chat(said)).system(item.text, { icon: item.icon }), item.id);
		else if (item.kind === "review") {
			talk = null;
			drawReview(said, item);
		}
	}
	const about = itemOf(frame, "context");
	if (about) drawContext(view, about);
	const box = itemOf(frame, "composer") ?? { text: "" };
	const composer = mark(el(view, "div", "team-composer"), "chat-box");
	const text = el(composer, "div", `team-composer-text${box.text ? "" : " is-empty"}`, box.text || "Message Claude Code…  (/ for commands)");
	caret(text, box);
	mark(button(composer, { variant: "icon", icon: "arrow-up", label: "Send" }).el, "chat-send");
	const foot = el(view, "div", "team-composer-foot");
	for (const [name, value] of [["Model", "Sonnet 5.6"], ["Effort", "High"], ["Mode", "Auto"]]) {
		el(foot, "span", "team-composer-key", name);
		el(foot, "span", "team-muted", value);
	}
}

/** The Context card a right-click's "Start a session about this" attaches: where the person was. */
function drawContext(view, item) {
	const box = card(el(view, "div", "team-context"), { title: "Context", icon: "crosshair", compact: true });
	keyed(box.el, item.id);
	chip(box.head, "App");
	button(box.head, { variant: "icon", icon: "x", label: "Remove context" });
	keyValue(box.body, [{ key: "App", value: item.app }, { key: "Element", value: item.element }]);
}

const REVIEW_SECTIONS = ["Trips screen", "Packing list", "Budget", "Data"];

/** The design review card: the note's sections down the side, one open with its decision, Approve all and Submit. */
function drawReview(parent, item) {
	const box = card(parent, { title: "Claude wants your review", icon: "clipboard-check", tone: "accent", attention: true });
	mark(keyed(box.el, item.id), "review").classList.add("team-review");
	badge(box.head, "1 of 1");
	el(box.head, "span", "team-grow");
	badge(box.head, "Design review");
	const cols = el(box.body, "div", "team-review-cols");
	const nav = el(cols, "div", "team-review-nav");
	REVIEW_SECTIONS.forEach((title, i) => listRow(nav, { title, active: i === 0 }));
	el(nav, "span", "team-link", "Open the full doc");
	const main = el(cols, "div", "team-review-main");
	el(main, "div", "", "A trip planner made from your notes.");
	const open = card(main, { title: "Trips screen", compact: true });
	el(open.body, "div", "team-muted", "One trip at a time. Two ways to lay out its days: see the drawings in the note.");
	const list = choiceList(open.body, {
		label: "Trips screen", indicator: "radio", value: item.pick ?? undefined, onChange() {},
		options: [{ value: "day", text: "Day cards", tag: "recommended", key: "1" }, { value: "line", text: "Timeline", key: "2" }],
	});
	for (const row of list.el.querySelectorAll(".hel-choice")) mark(row, `opt-${row.dataset.value}`);
	const own = el(open.body, "div", `team-own${item.text ? "" : " is-empty"}`, item.text || "Other…");
	caret(mark(own, "comment"), item);
	for (const title of REVIEW_SECTIONS.slice(1, 3)) {
		const row = el(main, "div", "team-review-row");
		el(row, "span", "team-review-title", title);
		el(row, "span", "team-muted", "Looks good");
	}
	el(box.footer, "span", "team-hint", "1–9 pick · Tab next · Enter submit");
	button(box.footer, { text: "Decline" });
	button(box.footer, { text: "Approve all" });
	mark(button(box.footer, { text: "Submit", variant: "primary", disabled: !item.pick }).el, "send");
}

const R = "recommended";
const WIZARD = [
	{ title: "What to make", label: "What should it be?", picked: ["Vault app"], options: [["Vault app", "Its own screens, made from your notes.", R], ["Plugin", "Changes how Helenite or your notes behave."], ["Theme", "Looks only."]] },
	{ title: "What it does", label: "Which of these?", multi: true, picked: ["Days, with the drive between stops", "Packing list", "Budget"], options: [["Days, with the drive between stops", "", R], ["Packing list", "", R], ["Budget", "", R], ["Statistics by year", ""]] },
	{ title: "Screens", label: "What screens is it for?", picked: ["Reactive"], options: [["Reactive", "Fits desktop, side bar and phone.", R], ["Desktop only", "Hard to use in the side bar or on a phone."], ["Mobile only", "Made for phones."]] },
	{ title: "Information", label: "Where does the information come from?", picked: ["Your notes"], options: [["Your notes", "One note per trip. No key needed.", R], ["A web service", "Maps and drive times. Needs a key."], ["Typed by hand", "You add trips in the app."]] },
	{ title: "How to build it", label: "How should this be built?", picked: ["Work queue initiative"], options: [["Work queue initiative", "An initiative with one task per piece of work, to start when you like.", R], ["Build here now", "Build it directly in this chat session."]] },
];

/** The agent's wizard, in a tab of its own: what it understood, then one step at a time. */
export function drawWizard(view, frame) {
	const item = itemOf(frame, "wizard");
	if (!item) return;
	const step = WIZARD[item.step];
	const box = card(el(view, "div", "team-wizard"), { title: "Trips", icon: "wand-sparkles", tone: "accent", attention: true });
	mark(box.el, "wiz");
	el(box.body, "div", "team-wizard-context", "I read your idea as: one place for each family trip, its days, what to pack and what it costs. I recommend a vault app, because it has screens of its own. Change anything that is wrong.");
	const steps = el(box.body, "div", "team-wizard-steps");
	WIZARD.forEach((s, i) => el(steps, "span", `team-wizard-step${i === item.step ? " is-current" : i < item.step ? " is-done" : ""}`, `${i + 1}  ${s.title}`));
	el(box.body, "div", "team-ask-question", step.label);
	const pane = keyed(el(box.body, "div", "team-wizard-pane"), `wiz-${item.step}`);
	choiceList(pane, {
		label: step.label, multi: Boolean(step.multi), indicator: step.multi ? "check" : "radio", value: step.multi ? step.picked : step.picked[0], onChange() {},
		options: step.options.map(([text, detail, tag], i) => ({ value: text, text, ...(detail ? { detail } : {}), ...(tag ? { tag } : {}), key: String(i + 1) })),
	});
	el(box.footer, "span", "team-hint", `Step ${item.step + 1} of ${WIZARD.length}`);
	if (item.step) button(box.footer, { text: "Back" });
	const last = item.step === WIZARD.length - 1;
	mark(button(box.footer, { text: last ? "Submit" : "Continue", variant: "primary" }).el, "wiz-next");
}
export const WIZARD_STEPS = WIZARD.length;

const DAYS = {
	Fri: [["Drive to the lake", "2h 10m"], ["Check in, cabin 4", "3 pm"]],
	Sat: [["Canoe hire", "10 am"], ["Picnic at the point", "1 pm"]],
	Sun: [["Pack up", "9 am"], ["Drive home", "2h 10m"]],
};

/** A mockup block, as a design note draws one: its title, Restart, and the screen inside a dashed edge. */
function mockup(parent, title) {
	const block = el(parent, "div", "team-mock");
	const head = el(block, "div", "team-mock-head");
	el(head, "span", "team-mock-title", title);
	button(head, { text: "Restart" });
	return el(block, "div", "team-mock-screen");
}

/** The design note the agent wrote, Designs/Trips.md: one line, then a drawing per option. The drawings respond. */
export function drawDoc(view, frame) {
	const item = itemOf(frame, "doc");
	if (!item) return;
	const page = el(view, "div", "team-doc");
	el(page, "div", "team-doc-h1", "Trips");
	el(page, "div", "team-doc-p", "An app for your family trips, made from one note per trip.");
	el(page, "div", "team-doc-h2", "Trips screen");
	el(page, "div", "team-doc-p", "One trip at a time. Two ways to lay out its days.");
	const pair = mark(el(page, "div", "team-doc-pair"), "doc");
	const cards = mockup(pair, "Option A: day cards");
	const days = segmented(cards, { ariaLabel: "Day", value: item.day, onChange() {}, options: Object.keys(DAYS).map((d) => ({ value: d, text: d })) });
	days.el.querySelectorAll(".hel-segment").forEach((b) => mark(b, b.textContent.toLowerCase()));
	for (const [what, when] of DAYS[item.day]) {
		const row = el(cards, "div", "team-stop is-card");
		el(row, "span", "", what);
		el(row, "span", "team-muted", when);
	}
	const line = mockup(pair, "Option B: timeline");
	for (const [day, stops] of Object.entries(DAYS)) el(line, "div", "team-timeline", `${day} · ${stops.map(([what]) => what).join(", ")}`);
}
