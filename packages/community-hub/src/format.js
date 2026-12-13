// How an entry's facts read: capabilities, findings, sizes and dates.
const CAPABILITIES = { "full-access": "Full access", network: "Network", shell: "Shell", files: "Files", eval: "Runs code", secrets: "Secrets", vault: "Reads notes", connectors: "Connectors", agent: "Agent" };
// The most telling first: a row shows only the first few.
const ORDER = Object.keys(CAPABILITIES);
const capitalize = (id) => id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, " ");

export const capabilityName = (c) => {
	if (c.id === "vault" && /(^|; )write: /.test(c.detail)) return c.detail.startsWith("read: ") ? "Reads and writes notes" : "Writes notes";
	// A plugin names no notes: its permission is the whole vault.
	if (c.id === "vault" && !c.detail) return "Vault files";
	return CAPABILITIES[c.id] ?? capitalize(c.id);
};
/** "read: a" reads as "a" beside "Reads notes"; with writing too, both words stay. */
export const capabilityDetail = (c) => (c.id === "vault" && !c.detail.includes("; ") ? c.detail.replace(/^(read|write): /, "") : c.detail);

export const sortCapabilities = (list) => [...list].sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));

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

const RULES = {
	"bad-entry": "Bad entry", "bad-manifest": "Bad manifest", "bad-lockfile": "Bad lockfile", "file-too-big": "File too big", "id-mismatch": "ID mismatch",
	"missing-file": "Missing file", "reserved-id": "Reserved ID", secret: "Hard-coded secret", "shadows-community": "Replaces a community plugin",
	large: "Large download", minified: "Minified code without source", "no-license": "No license file", "no-permissions": "No declared permissions",
	stale: "No recent release", "undeclared-use": "Undeclared use", "vulnerable-dependency": "Vulnerable dependency", "scan-error": "Scan failed",
};
export const ruleName = (rule) => RULES[rule] ?? capitalize(String(rule));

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
