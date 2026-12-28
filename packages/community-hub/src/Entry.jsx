// One entry's screen: how to use it (its README) and what each version changed, then what it may do (Security) and how it is kept (Health), a row per signal. A signal the scan could
// not work out says "Not checked". There is no score, and no install count.
import { useState } from "preact/hooks";
import { badge, button, callout, card, copyText, emptyState, errorState, keyValue, listRow, loadingState, openUrl, toolbar } from "@helenite/ui-kit";
import { LEVELS } from "@helenite/registry/words";
import { BADGES, canOpenListing, installText, linkTo, openListing, screenshotsOf, sourceOf } from "./data.js";
import { NOT_CHECKED, agoText, asksText, checksText, dayText, dependencyText, heleniteText, networkText, ruleName, sizeText } from "./format.js";
import { Kit } from "./kit.jsx";
import { drawReadme, parse } from "./readme.js";

/** Versions shown before "Show more", so a long history does not push Security off the page. */
const VERSIONS = 5;

const add = (parent, tag, cls, text) => {
	const el = parent.appendChild(parent.ownerDocument.createElement(tag));
	if (cls) el.className = cls;
	if (text !== undefined) el.textContent = text;
	return el;
};

/** `install` opens Community plugins on the entry; without it there is no button. */
function head(el, e, install) {
	const bar = toolbar(el, { label: "Entry" });
	add(bar, "h2", "ch-name", e.name);
	const b = BADGES[e.badge] ?? BADGES.community;
	badge(bar, b.text, b.tone).title = b.title;
	const actions = add(bar, "span", "ch-actions hel-toolbar-end");
	const source = sourceOf(e);
	if (source) button(actions, { variant: "icon", icon: "arrow-up-right", label: "Open the source", onClick: () => openUrl(source) });
	button(actions, { variant: "icon", icon: "link", label: "Copy link", onClick: () => void copyText(linkTo(e), "Link copied") });
	if (install) button(actions, { variant: "primary", text: "Install", onClick: install }).el.title = "Opens Community plugins on this item";
	const about = /[.!?]$/.test(e.description ?? "") ? e.description : `${e.description}.`;
	add(el, "p", "ch-about", `${about} By ${e.author}.`);
}

function screenshots(el, e, api) {
	const urls = screenshotsOf(e);
	if (!urls.length) return;
	const strip = add(el, "div", "ch-shots");
	urls.forEach((url, i) => {
		const img = add(strip, "img", "ch-shot");
		img.alt = `${e.name} screenshot ${i + 1}`;
		img.loading = "lazy";
		img.addEventListener("error", () => { img.remove(); if (!strip.children.length) strip.remove(); });
		img.src = api.net.asset?.(url) ?? url;
	});
}

function security(el, e) {
	const facts = e.health ?? {};
	const body = card(el, { title: "Security" }).body;
	keyValue(body, [
		{ key: "Asks for", value: asksText(e.capabilities) },
		{ key: "Network and secrets", value: networkText(e.capabilities) },
		{ key: "Checks", value: checksText(e.findings) },
		{ key: "Vulnerable dependencies", value: dependencyText(facts.dependencies) },
		{ key: "Built from source here", value: facts.builtFromSource === true ? "Yes" : NOT_CHECKED },
		{ key: "Reviewed version", value: e.version ?? NOT_CHECKED },
	]);
	// What the checks found, under the count.
	for (const f of e.findings) {
		const text = f.file ? `${f.message} (${f.file})` : f.message;
		listRow(body, { title: ruleName(f.rule), sub: text, status: LEVELS[f.level] ?? LEVELS.warn }).title = text;
	}
}

function upkeep(el, e) {
	const facts = e.health ?? {};
	keyValue(card(el, { title: "Health" }).body, [
		{ key: "Works with Helenite", value: heleniteText(facts.helenite) },
		{ key: "Last release", value: agoText(facts.lastRelease) ?? NOT_CHECKED },
		{ key: "Open issues", value: Number.isInteger(facts.openIssues) ? String(facts.openIssues) : NOT_CHECKED },
		{ key: "Last commit", value: agoText(facts.lastCommit) ?? NOT_CHECKED },
		{ key: "License", value: e.license ?? "None" },
		{ key: "Size", value: facts.sizeBytes ? sizeText(facts.sizeBytes) : NOT_CHECKED },
	]);
}

/** `draw` fills a part that is hidden until "Show more" is clicked. */
function showMore(body, draw) {
	const rest = add(body, "div");
	rest.hidden = true;
	draw(rest);
	const toggle = button(body, {
		text: "Show more",
		onClick: () => {
			rest.hidden = !rest.hidden;
			toggle.setText(rest.hidden ? "Show more" : "Show less");
			toggle.el.setAttribute("aria-expanded", String(!rest.hidden));
			// Folding a long text would leave the reader far below it.
			if (rest.hidden) toggle.el.scrollIntoView?.({ block: "nearest" });
		},
	});
	toggle.el.setAttribute("aria-expanded", "false");
}

function howTo(el, e) {
	const { shown, more } = parse(e.readme);
	if (!shown.length) return;
	const body = add(card(el, { title: "How to use it" }).body, "div", "ch-read");
	drawReadme(body, shown);
	if (more.length) showMore(body, (rest) => drawReadme(rest, more));
}

function versions(el, e) {
	if (!e.changelog.length) return;
	const body = add(card(el, { title: "Versions" }).body, "div");
	const draw = (parent, list) => {
		for (const c of list) listRow(parent, { title: String(c.version), meta: dayText(c.date), sub: c.notes || undefined, subLines: 2, tooltip: c.notes || undefined });
	};
	draw(body, e.changelog.slice(0, VERSIONS));
	const older = e.changelog.slice(VERSIONS);
	if (older.length) showMore(body, (rest) => draw(rest, older));
}

export function drawEntry(el, e, api, install) {
	head(el, e, install);
	if (e.deprecated) callout(el, { tone: "warning", text: "Retired: its author no longer offers it." });
	if (e.capabilities.some((c) => c.id === "full-access")) {
		callout(el, { tone: "warning", text: "Full access: a plugin without declared permissions can read and change every file and use the network." });
	}
	if (!e.deprecated && !install) callout(el, { text: installText(e) });
	screenshots(el, e, api);
	howTo(el, e);
	versions(el, e);
	security(el, e);
	upkeep(el, e);
}

export default function Entry({ data, id, api, retry }) {
	// The entry whose window did not open: it says where to go in words instead.
	const [failed, setFailed] = useState(null);
	return (
		<div class="ch-screen ch-entry hel-page is-readable">
			<Kit
				draw={(el) => {
					if (data.status === "loading") return void loadingState(el, "Loading the Hub…");
					if (data.status === "error") return void errorState(el, "The Hub's list could not be loaded.", retry);
					const found = data.entries.find((e) => e.id === id);
					if (!found) return void emptyState(el, "This entry is not on the Hub.");
					const install = async () => { if (!(await openListing(found, api))) setFailed(id); };
					drawEntry(el, found, api, failed !== id && canOpenListing(found, api) ? install : undefined);
				}}
				deps={[data, id, failed]}
			/>
		</div>
	);
}
