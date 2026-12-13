// How an entry's facts read: capabilities, sizes and dates. The words for capabilities and findings are the registry's.
import { capabilityDetail, capabilityName, ruleName, sortCapabilities } from "@helenite/registry/words";
export { capabilityDetail, capabilityName, ruleName, sortCapabilities };

/** A row's chips: the kind, up to what fits of what it asks for, then how many warnings (the full-access chip says its own). */
export function chipsOf(entry, kinds) {
	const caps = sortCapabilities(entry.capabilities);
	const full = caps.some((c) => c.id === "full-access");
	const warnings = entry.findings.filter((f) => !(full && f.rule === "no-permissions")).length;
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

export function dependencyText(dependencies) {
	if (!dependencies) return "Not checked";
	const bad = dependencies.vulnerable ?? [];
	return bad.length ? `${bad.length} vulnerable: ${bad.join(", ")}` : "None known vulnerable";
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
