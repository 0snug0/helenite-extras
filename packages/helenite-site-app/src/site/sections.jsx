// The sections a page is made of, drawn with Helenite's design-system parts. MDX hands this map to every page, so
// `<Hero>` in a page is `Hero` here. A component that is not in the map gets a notice (unsupported.jsx, wired in at build).
import { createContext, toChildArray } from "preact";
import { useContext } from "preact/hooks";
import { button, callout, card, codeBlock, columnGrid, copyText, disclosure, hero, sectionHeading } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";

/** What a page needs from the site: `follow(href)` opens a link, `hrefOf(href)` its address on the web (or null). */
export const SiteContext = createContext({ follow: () => {}, hrefOf: () => null });

/** A button that follows `href`; `data-href` lets the web export draw it as a plain link. */
export function linkButton(parent, { text, href, variant, icon }, { follow, hrefOf }) {
	const b = button(parent, { text, variant, icon, onClick: () => follow(href) });
	const to = hrefOf(href);
	if (to) b.el.dataset.href = to;
	return b;
}

/** `<Hero title lead action href secondary secondaryHref>`: `ui.hero`, the page's opening (its `h1`). */
function Hero({ title, lead, action, href, secondary, secondaryHref }) {
	const site = useContext(SiteContext);
	return (
		<Part draw={(el) => {
			const h = hero(el, { title: title ?? "", lead });
			if (action && href) linkButton(h.actions, { text: action, href, variant: "primary" }, site);
			if (secondary && secondaryHref) linkButton(h.actions, { text: secondary, href: secondaryHref }, site);
		}} deps={[title, lead, action, href, secondary, secondaryHref, site]} />
	);
}

/** `<Features>`: `ui.columnGrid`, as many features to a row as fit (one column in a narrow pane). */
function Features({ children }) {
	return <Part draw={(el) => columnGrid(el, { min: 200 })}>{children}</Part>;
}

/**
 * `<Feature icon title href label>`: a `ui.card` with a Lucide icon and the text as its body. With `href`, an icon
 * button at the end of the title line follows it; `label` is its tooltip ("Read about <title>" unless given).
 */
function Feature({ icon, title, href, label, children }) {
	const site = useContext(SiteContext);
	return (
		<Part draw={(el) => {
			const c = card(el, { title, icon });
			if (href) {
				const tip = label ?? `Read about ${title}`;
				const b = button(c.head, { icon: "arrow-up-right", label: tip, variant: "icon", onClick: () => site.follow(href) });
				b.el.title = tip;
				b.el.classList.add("hsite-open");
				const to = site.hrefOf(href);
				if (to) b.el.dataset.href = to;
			}
			return c.body;
		}} deps={[icon, title, href, label, site]}>
			<div class="hsite-text">{children}</div>
		</Part>
	);
}

/** `<Faq title>`: a heading ("Questions" unless given) and the questions under it. */
function Faq({ title, children }) {
	return (
		<section class="hsite-faq">
			<Part draw={(el) => { sectionHeading(el, { title: title ?? "Questions" }); }} deps={[title]} />
			<div class="hsite-stack">{children}</div>
		</section>
	);
}

/** `<Question title open>`: `ui.disclosure`, closed until clicked unless `open`, the answer as its body. */
function Question({ title, open, children }) {
	return <Part draw={(el) => disclosure(el, { title: title ?? "", open: !!open }).body} deps={[title, open]}><div class="hsite-text">{children}</div></Part>;
}

/** `<Cta title action href>`: the closing call to action, a `ui.card` that stands out, one primary button. */
function Cta({ title, action, href, children }) {
	const site = useContext(SiteContext);
	return (
		<Part draw={(el) => {
			const c = card(el, { title, attention: true, tone: "accent" });
			c.el.classList.add("hsite-cta");
			if (action && href) linkButton(c.footer, { text: action, href, variant: "primary" }, site);
			return c.body;
		}} deps={[title, action, href, site]}>
			{children}
		</Part>
	);
}

const TONES = { Note: "info", Info: "info", Tip: "accent", Warning: "warning", Check: "success", Danger: "danger" };
const callouts = Object.fromEntries(Object.entries(TONES).map(([name, tone]) => {
	const C = ({ children }) => <Part draw={(el) => callout(el, { tone, text: "" }).el.querySelector(".hel-callout-text")} deps={[tone]}>{children}</Part>;
	C.displayName = name;
	return [name, C];
}));

/** A code fence: `ui.codeBlock` with a Copy button. */
function Pre({ children }) {
	const code = children?.props ?? {};
	const text = toChildArray(code.children).join("").replace(/\n$/, "");
	const lang = /language-([\w+-]+)/.exec(code.className ?? code.class ?? "")?.[1] ?? "";
	return <Part draw={(el) => { codeBlock(el, text, { title: String(code["data-meta"] ?? "").trim() || lang, onCopy: (c) => copyText(c) }); }} deps={[text, lang]} />;
}

/** Every link in a page: another page changes the route, `http(s)` opens in the browser, `helenite://app/<id>` an app. */
function A({ href, children, ...rest }) {
	const { follow, hrefOf } = useContext(SiteContext);
	const onClick = (e) => {
		if (!href || href.startsWith("#")) return;
		e.preventDefault();
		follow(href);
	};
	return <a {...rest} href={hrefOf(href) ?? href} onClick={onClick}>{children}</a>;
}

/** Markdown between sections: each paragraph or list is prose. */
const P = ({ children }) => <p class="hsite-prose">{children}</p>;

export const components = { ...callouts, Hero, Features, Feature, Faq, Question, Cta, pre: Pre, a: A, p: P };
