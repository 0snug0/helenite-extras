// Mintlify's components, drawn with Helenite's design-system parts. MDX hands this map to every page, so `<Note>` in a
// page is `Note` here. A component that is not in the map gets a notice instead (unsupported.jsx, wired in at build).
import { toChildArray } from "preact";
import { useContext, useState } from "preact/hooks";
import { callout, card, codeBlock, columnGrid, copyText, disclosure, button, tabs } from "@helenite/ui-kit";
import { DocsContext } from "./context.js";
import { Part } from "./Part.jsx";
import { Picture } from "./Picture.jsx";
import { SectionLink } from "./SectionLink.jsx";
import { slugOf } from "./nav.js";

export { DocsContext };

const TONES = { Note: "info", Info: "info", Tip: "accent", Warning: "warning", Check: "success", Danger: "danger" };

function Callout({ tone, children }) {
	return <Part draw={(el) => callout(el, { tone, text: "" }).el.querySelector(".hel-callout-text")} deps={[tone]}>{children}</Part>;
}
const callouts = Object.fromEntries(Object.entries(TONES).map(([name, tone]) => {
	const C = ({ children }) => <Callout tone={tone}>{children}</Callout>;
	C.displayName = name;
	return [name, C];
}));

/** The code, language and title of a fence (`pre` > `code`), from MDX's vnodes. */
function fenceOf(vnode) {
	const code = vnode?.props?.children?.props ?? vnode?.props ?? {};
	const text = toChildArray(code.children).join("").replace(/\n$/, "");
	const lang = /language-([\w+-]+)/.exec(code.className ?? code.class ?? "")?.[1] ?? "";
	const meta = String(code["data-meta"] ?? "").trim();
	return { text, lang, title: meta || lang };
}

const KEYS = /^(Cmd|Ctrl|Shift|Alt|Option)\+\S+$/;

/** Inline code; a key combination is marked so it never splits across lines. */
function Code({ children, ...props }) {
	const keys = KEYS.test(toChildArray(children).join(""));
	return <code {...props} class={keys ? "hdocs-keys" : props.className}>{children}</code>;
}

/** A code fence: `ui.codeBlock` with its title (the fence's meta, or its language) and a Copy button. */
function Pre(props) {
	const { text, title } = fenceOf({ props });
	return <Part draw={(el) => { codeBlock(el, text, { title, onCopy: (c) => copyText(c) }); }} deps={[text, title]} />;
}

/** `<CodeGroup>`: the fences behind `ui.tabs`, one tab per fence. */
function CodeGroup({ children }) {
	const fences = toChildArray(children).filter((c) => c && typeof c === "object").map(fenceOf);
	const [at, setAt] = useState(0);
	const shown = fences[Math.min(at, fences.length - 1)];
	return (
		<div class="hdocs-group">
			<Part draw={(el) => { tabs(el, { tabs: fences.map((f, i) => ({ id: String(i), text: f.title || `Code ${i + 1}` })), value: String(at), onSelect: (id) => setAt(Number(id)) }); }} deps={[fences.map((f) => f.title).join("\n"), at]} />
			{shown && <Part draw={(el) => { codeBlock(el, shown.text, { title: shown.lang, onCopy: (c) => copyText(c) }); }} deps={[shown.text, shown.lang]} />}
		</div>
	);
}

/** `<Tabs>` of `<Tab title>`: `ui.tabs`, and the chosen tab's content under it. */
function Tabs({ children }) {
	const list = toChildArray(children).filter((c) => c && typeof c === "object" && c.props);
	const [at, setAt] = useState(0);
	const shown = list[Math.min(at, list.length - 1)];
	return (
		<div class="hdocs-group">
			<Part draw={(el) => { tabs(el, { tabs: list.map((t, i) => ({ id: String(i), text: t.props.title ?? `Tab ${i + 1}` })), value: String(at), onSelect: (id) => setAt(Number(id)) }); }} deps={[list.map((t) => t.props.title).join("\n"), at]} />
			<div class="hdocs-tab-panel">{shown?.props.children}</div>
		</div>
	);
}
const Tab = ({ children }) => <div>{children}</div>;

/** `<Card title href>`: `ui.card`; with `href`, a "Read more" button that follows it. */
function Card({ title, href, children }) {
	const { follow } = useContext(DocsContext);
	return (
		<Part draw={(el) => {
			const c = card(el, { title });
			if (href) button(c.footer, { text: "Read more", icon: "arrow-right", onClick: () => follow(href) });
			return c.body;
		}} deps={[title, href]}>
			<div class="hdocs-card-text">{children}</div>
		</Part>
	);
}

/** `<CardGroup cols>` and `<Columns cols>`: `ui.columnGrid`, as many cards to a row as fit. */
function CardGroup({ children }) {
	return <Part draw={(el) => columnGrid(el, { min: 200 })}>{children}</Part>;
}

/** `<Accordion title>`: `ui.disclosure`, closed unless `defaultOpen`. */
function Accordion({ title, defaultOpen, children }) {
	return <Part draw={(el) => disclosure(el, { title: title ?? "", open: defaultOpen === true || defaultOpen === "true" }).body} deps={[title]}>{children}</Part>;
}
const AccordionGroup = ({ children }) => <div class="hdocs-stack">{children}</div>;

/** `<Steps>` of `<Step title>`: a numbered list, each step's title in bold. */
const Steps = ({ children }) => <ol class="hdocs-steps">{children}</ol>;
const Step = ({ title, children }) => <li class="hdocs-step">{title && <strong class="hdocs-step-title">{title}</strong>}{children}</li>;

/** `<Frame caption>`: the image in a plain card. */
function Frame({ caption, children }) {
	return (
		<Part draw={(el) => card(el, {}).body} deps={[]}>
			<div class="hdocs-frame" data-caption={caption}>{children}</div>
			{caption && <div class="hdocs-muted">{caption}</div>}
		</Part>
	);
}

/** The words of a heading's children, to make its id from. */
const textOf = (children) => toChildArray(children).map((c) => (c && typeof c === "object" ? textOf(c.props?.children) : String(c ?? ""))).join("");

/** `##` and `###`: the id the build's index gives the heading (so the outline and a `#heading` link can scroll to it), and its link button. */
function heading(Tag) {
	return ({ children, ...rest }) => {
		const id = slugOf(textOf(children)) || undefined;
		return <Tag {...rest} id={id}>{children}{id && <SectionLink id={id} />}</Tag>;
	};
}
const H2 = heading("h2");
const H3 = heading("h3");

/**
 * Every link in a page: another page (or a heading, `#heading`) changes the route, `http(s)` opens in the browser,
 * `helenite://app/<id>` an app.
 */
function A({ href, children, ...rest }) {
	const { follow } = useContext(DocsContext);
	const onClick = (e) => {
		if (!href) return;
		e.preventDefault();
		follow(href);
	};
	return <a {...rest} href={href} onClick={onClick}>{children}</a>;
}

export const components = {
	...callouts, pre: Pre, code: Code, a: A, h2: H2, h3: H3, img: Picture,
	CodeGroup, Tabs, Tab, Card, CardGroup, Columns: CardGroup, Accordion, AccordionGroup, Steps, Step, Frame,
};
