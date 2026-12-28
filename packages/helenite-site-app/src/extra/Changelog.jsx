// The changelog: the docs' own entries (docs/site/start/changelog.mdx), narrowed to one area, with links that open the
// docs. The chosen area is in the route (`area`), so Back and Forward walk it. Home's button to the newest change is here too.
import { createContext, toChildArray } from "preact";
import { useContext, useLayoutEffect, useRef } from "preact/hooks";
import { card, emptyState, segmented } from "@helenite/ui-kit";
import * as log from "site:changelog";
import { Part } from "../site/Part.jsx";
import { SiteContext, components, linkButton } from "../site/sections.jsx";
import { AREAS } from "./areas.js";

/** `area` ("" is All), `setArea(area)` and `openDocs(page, at)`, from App. */
export const ChangelogContext = createContext({ area: "", setArea: () => {}, openDocs: () => {} });

const OPTIONS = [{ value: "", text: "All" }, ...AREAS.map((a) => ({ value: a.toLowerCase(), text: a }))];

/** The area row. Drawn once and then only repainted, so a keyboard user keeps their place. */
function Areas({ area, setArea }) {
	const ref = useRef(null);
	const handle = useRef(null);
	const set = useRef(setArea);
	set.current = setArea;
	useLayoutEffect(() => {
		ref.current.replaceChildren();
		handle.current = segmented(ref.current, { ariaLabel: "Area", value: area, options: OPTIONS, onChange: (v) => set.current(v) });
	}, []); // eslint-disable-line react-hooks/exhaustive-deps
	useLayoutEffect(() => handle.current.setValue(area), [area]);
	return <div ref={ref} class="hsite-areas" />;
}

/** A link in an entry: a docs page ("/write/editor#fold-a-section") opens the docs, anything else as on any page. */
function DocsLink({ href, children }) {
	const { openDocs } = useContext(ChangelogContext);
	if (!href?.startsWith("/")) return <components.a href={href}>{children}</components.a>;
	const [page, at] = href.slice(1).split("#");
	// The address is the docs' beside the site on the web, so the drawn page's link works without script.
	const onClick = (e) => { e.preventDefault(); openDocs(page, at); };
	return <a href={`/docs/${page}/${at ? `?at=${at}` : ""}`} onClick={onClick}>{children}</a>;
}

/** A list line. Its bold area word narrows the list and is not repeated on the site. */
function Line({ children }) {
	const { area } = useContext(ChangelogContext);
	const [first, ...rest] = toChildArray(children);
	const word = first?.type === "strong" ? AREAS.find((a) => toChildArray(first.props.children).join("") === `${a}.`) : null;
	if (area && word?.toLowerCase() !== area) return null;
	if (!word) return <li>{children}</li>;
	if (typeof rest[0] === "string") rest[0] = rest[0].replace(/^\s+/, "");
	return <li>{rest}</li>;
}

/** `<Update label description areas>`: one changelog entry, a `ui.card` titled with its date; gone when it has no line in the area. */
export function Update({ label, description, areas = "", children }) {
	const { area } = useContext(ChangelogContext);
	if (area && !areas.split(" ").includes(area)) return null;
	return (
		<Part draw={(el) => card(el, { title: label ?? "", prose: true }).body} deps={[label]}>
			{description && <p class="hsite-text">{description}</p>}
			{children}
		</Part>
	);
}

/** `<Changelog>`: the docs' changelog, newest first, under the areas, or a line when it has no entry. */
export function Changelog({ Content = log.Content, entries = log.entries, areas = log.areas, extra }) {
	const { area, setArea } = useContext(ChangelogContext);
	if (!Content || !entries) return <Part draw={(el) => { emptyState(el, "Nothing to report yet."); }} />;
	return (
		<div class="hsite-stack hsite-changelog">
			<Areas area={area} setArea={setArea} />
			{area && !areas.includes(area) && <Part key="none" draw={(el) => { emptyState(el, "Nothing here yet."); }} />}
			{/* In a card a paragraph is plain prose (the card spaces it), not the page's own. */}
			<Content key="entries" components={{ ...components, ...extra, p: "p", a: DocsLink, li: Line }} />
		</div>
	);
}

/** Home's one line about the newest entry, opening the changelog. Nothing when there is none. */
export function Newest({ text = log.newest }) {
	const site = useContext(SiteContext);
	if (!text) return null;
	return (
		<div class="hsite-new">
			<Part draw={(el) => {
				const b = linkButton(el, { text: `New: ${text}`, href: "/changelog", icon: "arrow-right" }, site);
				b.el.classList.add("hsite-newest");
				b.el.title = "Open the changelog";
			}} deps={[text, site]} />
		</div>
	);
}
