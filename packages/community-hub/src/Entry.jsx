// One entry's screen. A card with nothing in it is left out.
import { badge, button, callout, card, copyText, emptyState, errorState, keyValue, listRow, loadingState, openUrl, table, toolbar } from "@helenite/ui-kit";
import { BADGES, installText, linkTo, screenshotsOf, sourceOf } from "./data.js";
import { agoText, capabilityDetail, capabilityName, dayText, dependencyText, ruleName, sizeText, sortCapabilities } from "./format.js";
import { Kit } from "./kit.jsx";

const add = (parent, tag, cls, text) => {
	const el = parent.appendChild(parent.ownerDocument.createElement(tag));
	if (cls) el.className = cls;
	if (text !== undefined) el.textContent = text;
	return el;
};

function head(el, e) {
	const bar = toolbar(el, { label: "Entry" });
	add(bar, "h2", "ch-name", e.name);
	const b = BADGES[e.badge] ?? BADGES.community;
	badge(bar, b.text, b.tone).title = b.title;
	const actions = add(bar, "span", "ch-actions hel-toolbar-end");
	const source = sourceOf(e);
	if (source) button(actions, { variant: "icon", icon: "arrow-up-right", label: "Open the source", onClick: () => openUrl(source) });
	button(actions, { variant: "icon", icon: "link", label: "Copy link", onClick: () => void copyText(linkTo(e), "Link copied") });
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

function cards(el, e) {
	const caps = sortCapabilities(e.capabilities).filter((c) => c.id !== "full-access");
	if (caps.length) {
		table(card(el, { title: "What it can do" }).body, {
			columns: [
				{ key: "asks", title: "Asks for", cell: capabilityName },
				{ key: "detail", title: "Detail", className: "ch-detail", cell: capabilityDetail },
				{ key: "found", title: "Found", fit: true, cell: (c) => (c.source === "detected" ? "Detected" : "Declared") },
			],
			rows: caps,
		});
	}
	if (e.findings.length) {
		const body = card(el, { title: "Checks" }).body;
		for (const f of e.findings) {
			const text = f.file ? `${f.message} (${f.file})` : f.message;
			const fail = f.level === "fail";
			listRow(body, { title: ruleName(f.rule), sub: text, status: { text: fail ? "Failed" : "Warning", tone: fail ? "danger" : "warning" } }).title = text;
		}
	}
	const health = e.health;
	if (health) {
		const facts = [
			["Scanned version", e.version],
			["Size", health.sizeBytes ? sizeText(health.sizeBytes) : null],
			["Dependencies", dependencyText(health.dependencies)],
			["Last release", agoText(health.lastRelease)],
			["License", e.license ?? "None"],
		];
		keyValue(card(el, { title: "Health" }).body, facts.filter(([, v]) => v).map(([key, value]) => ({ key, value: String(value) })));
	}
	if (e.changelog.length) {
		const body = card(el, { title: "Versions" }).body;
		for (const c of e.changelog) {
			const row = listRow(body, { title: String(c.version), meta: dayText(c.date), sub: c.notes || undefined });
			if (c.notes) row.title = c.notes;
		}
	}
}

export function drawEntry(el, e, api) {
	head(el, e);
	if (e.deprecated) callout(el, { tone: "warning", text: "Retired: its author no longer offers it." });
	if (e.capabilities.some((c) => c.id === "full-access")) {
		callout(el, { tone: "warning", text: "Full access: a plugin without declared permissions can read and change every file and use the network." });
	}
	if (!e.deprecated) callout(el, { text: installText(e) });
	screenshots(el, e, api);
	cards(el, e);
}

export default function Entry({ data, id, api, retry }) {
	return (
		<div class="ch-screen ch-entry hel-page is-readable">
			<Kit
				draw={(el) => {
					if (data.status === "loading") return void loadingState(el, "Loading the Hub…");
					if (data.status === "error") return void errorState(el, "The Hub's list could not be loaded.", retry);
					const found = data.entries.find((e) => e.id === id);
					if (!found) return void emptyState(el, "This entry is not on the Hub.");
					drawEntry(el, found, api);
				}}
				deps={[data, id]}
			/>
		</div>
	);
}
