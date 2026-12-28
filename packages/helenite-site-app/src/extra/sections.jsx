// The sections this site adds to the app-site renderer's own (Hero, Features, Faq, Cta): the opening with the
// intro video, that video (Video.jsx), a demo on its own, the "showcase" (text beside a demo) and the changelog (Changelog.jsx). Drawn with design-system parts and
// `@helenite/demos`; the layout, and look B, are in src/style.css.
import { useContext } from "preact/hooks";
import { hero } from "@helenite/ui-kit";
import { Demo as ProductDemo } from "@helenite/demos";
import { Changelog, Newest, Update } from "./Changelog.jsx";
import { Part } from "../site/Part.jsx";
import { Video } from "./Video.jsx";
import { DOCS, buildUrl } from "./release.js";
import { SiteContext, components, linkButton } from "../site/sections.jsx";
import { Simulator } from "../sim/Simulator.jsx";

/** `<Demo name>`: one product demo (`write`, `agent`, `queue` or `build`), playing in a loop. */
function Demo({ name }) {
	return <div class="hsite-demo"><ProductDemo name={name} /></div>;
}

/**
 * `<Opening video title lead action href secondary secondaryHref>`: the page's opening, `ui.hero` with the intro
 * video (its address). Look A centres the hero over the video; look B puts the hero, left-aligned, beside it.
 * While there is no public build, the `noBuild*` attributes are its two buttons instead.
 */
function Opening({ video, title, lead, noBuild, noBuildHref, noBuildSecondary, noBuildSecondaryHref, ...props }) {
	const site = useContext(SiteContext);
	const { action, href, secondary, secondaryHref } = buildUrl() ? props : { action: noBuild, href: noBuildHref, secondary: noBuildSecondary, secondaryHref: noBuildSecondaryHref };
	return (
		<section class="hsite-opening">
			<div class="hsite-opening-text">
				<Part draw={(el) => {
					const h = hero(el, { title: title ?? "", lead });
					if (action && href) linkButton(h.actions, { text: action, href, variant: "primary" }, site);
					if (secondary && secondaryHref) linkButton(h.actions, { text: secondary, href: secondaryHref }, site);
				}} deps={[title, lead, action, href, secondary, secondaryHref, site]} />
				<Newest />
			</div>
			{video && <Video src={video} label="Play the intro (54 seconds)" alt="Helenite: a reading list app beside the agent session that was started from it" />}
		</section>
	);
}

/** The renderer's `<Cta>`, with `noBuild` and `noBuildHref` as its button while there is no public build. */
function Cta({ action, href, noBuild, noBuildHref, ...props }) {
	const out = buildUrl() ? { action, href } : { action: noBuild, href: noBuildHref };
	return <components.Cta {...props} {...out} />;
}

/**
 * `<GetHelenite title lead noBuildLead download demo docs>`: the Get Helenite page's opening. With a public build, one
 * button that downloads it; without one, the demo and the docs, so there is no dead Download button.
 */
function GetHelenite({ title, lead, noBuildLead, download, demo, docs }) {
	const site = useContext(SiteContext);
	const url = buildUrl();
	return (
		<Part draw={(el) => {
			const h = hero(el, { title: title ?? "", lead: url ? lead : noBuildLead });
			if (url) linkButton(h.actions, { text: download, href: url, variant: "primary" }, site);
			else {
				linkButton(h.actions, { text: demo, href: "/demo", variant: "primary" }, site);
				linkButton(h.actions, { text: docs, href: DOCS }, site);
			}
		}} deps={[title, lead, noBuildLead, download, demo, docs, url, site]} />
	);
}

/**
 * `<Showcase id title demo action href>`: a heading, the text and one button beside a product demo; in a narrow pane
 * the demo goes under the text. `id` is the anchor (/features/#agents). In look B every other one is a band.
 */
function Showcase({ id, title, demo, action = "Read more", href, children }) {
	const site = useContext(SiteContext);
	return (
		<section class="hsite-showcase" id={id}>
			<div class="hsite-showcase-text">
				<h2>{title}</h2>
				{children && <div class="hsite-text">{children}</div>}
				{href && <Part draw={(el) => { linkButton(el, { text: action, href, icon: "arrow-right" }, site).el.classList.add("hsite-more"); }} deps={[action, href, site]} />}
			</div>
			{demo && <Demo name={demo} />}
		</section>
	);
}

const Log = (props) => <Changelog extra={extra} {...props} />;

export const extra = { Opening, Video, Demo, Showcase, Cta, GetHelenite, Changelog: Log, Update, Simulator };
