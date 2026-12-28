// How an entry's facts read: capabilities, sizes and dates. The words for capabilities and findings are the registry's.
import { parseRange } from "@helenite/registry/range";
import { capabilityDetail, capabilityName, ruleName, sortCapabilities } from "@helenite/registry/words";
export { capabilityDetail, capabilityName, ruleName, sortCapabilities };

/**
 * A row's chips: the kind, up to what fits of what it asks for, then how many warnings (the full-access chip says its
 * own). An Official item's missing license is this repository's, shared by all of them: only its page says it.
 */
export function chipsOf(entry, kinds) {
	const caps = sortCapabilities(entry.capabilities);
	const full = caps.some((c) => c.id === "full-access");
	const said = (f) => (full && f.rule === "no-permissions") || (entry.badge === "official" && f.rule === "no-license");
	const warnings = entry.findings.filter((f) => !said(f)).length;
	// Full access covers the rest.
	const shown = full ? caps.slice(0, 1) : caps.filter((c, i) => caps.findIndex((o) => o.id === c.id) === i).slice(0, warnings ? 2 : 3);
	return [
		{ text: kinds[entry.kind] ?? entry.kind },
		...shown.map((c) => (c.id === "full-access" ? { text: capabilityName(c), tone: "warning" } : { text: capabilityName(c) })),
		...(warnings ? [{ text: `${warnings} ${warnings === 1 ? "warning" : "warnings"}`, tone: "warning" }] : []),
	];
}

export function sizeText(bytes) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** What a signal says when the scan could not work it out. */
export const NOT_CHECKED = "Not checked";

/** The packages with a known advisory: their names, "None", or not checked (no lockfile, or no answer). */
export function dependencyText(dependencies) {
	if (!dependencies) return NOT_CHECKED;
	const bad = dependencies.vulnerable ?? [];
	return bad.length ? bad : "None";
}

/** What it asks for besides the network and secrets, each with what it reaches. */
export function asksText(capabilities) {
	const asks = sortCapabilities(capabilities).filter((c) => c.id !== "network" && c.id !== "secrets");
	const items = asks.map((c) => {
		// Full access says what it is in the callout above.
		const detail = c.id === "full-access" ? "" : capabilityDetail(c);
		const found = c.source === "detected" ? "found in the code, not declared" : "";
		const notes = [detail, found].filter(Boolean).join("; ");
		return notes ? `${capabilityName(c)} (${notes})` : capabilityName(c);
	});
	return items.length > 1 ? items : (items[0] ?? "Nothing");
}

/** The hosts and secret names it declares, and network use the scan found that it did not. */
export function networkText(capabilities) {
	const items = sortCapabilities(capabilities)
		.filter((c) => c.id === "network" || c.id === "secrets")
		.map((c) => {
			if (c.source === "detected") return `${capabilityName(c)}: found in the code, not declared`;
			return `${capabilityName(c)}: ${capabilityDetail(c) || (c.id === "network" ? "any host" : "declared")}`;
		});
	return items.length > 1 ? items : (items[0] ?? "None declared, none found");
}

/** "Passed", or how many findings of each level. */
export function checksText(findings) {
	const failed = findings.filter((f) => f.level === "fail").length;
	const warnings = findings.length - failed;
	const parts = [failed && `${failed} failed`, warnings && `${warnings} ${warnings === 1 ? "warning" : "warnings"}`].filter(Boolean);
	return parts.join(", ") || "Passed";
}

const short = ([major, minor, patch]) => (patch ? `${major}.${minor}.${patch}` : `${major}.${minor}`);

/** A `helenite` range in words: "0.9 and later". A form the app cannot read is shown as written. */
export function rangeText(range) {
	const r = parseRange(range);
	if (!r) return `Unreadable range: ${range}`;
	if (r.form === "exact") return `${short(r.min)} only`;
	if (r.form === "from") return `${short(r.min)} and later`;
	return `${short(r.min)} and later, below ${short(r.below)}`;
}

/** The versions it works with, and whether the current Helenite is one of them. */
export function heleniteText(signal) {
	if (!signal) return NOT_CHECKED;
	if (!signal.range) return "Every version";
	const text = rangeText(signal.range);
	if (signal.supported === true) return `${text}: current`;
	if (signal.supported === false) return `${text}: not the current ${signal.current}`;
	return text;
}

const valid = (iso) => typeof iso === "string" && !Number.isNaN(Date.parse(iso));

/** "3 days ago", "2 months ago"; null when unknown. */
export function agoText(iso, now = Date.now()) {
	if (!valid(iso)) return null;
	const days = Math.max(0, Math.floor((now - Date.parse(iso)) / 86400000));
	const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
	if (days < 45) return format.format(-days, "day");
	if (days < 365) return format.format(-Math.round(days / 30), "month");
	return format.format(-Math.floor(days / 365), "year");
}

/** "Dec 9", with the year when it is not this one; undefined when unknown. */
export function dayText(iso, now = new Date()) {
	if (!valid(iso)) return undefined;
	const date = new Date(iso);
	const year = date.getUTCFullYear() === now.getUTCFullYear() ? {} : { year: "numeric" };
	return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC", ...year });
}
