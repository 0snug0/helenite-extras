// Where a project's listing stands, from the Hub's index.json. No DOM.
import { HUB_URL, compareVersions } from "@helenite/registry";

async function json(api, name, ok) {
	try {
		const res = await api.net.fetch({ url: `${HUB_URL}${name}` });
		if (res.status >= 400) return null;
		const body = res.json ?? JSON.parse(res.text);
		return ok(body) ? body : null;
	} catch {
		return null;
	}
}

/** `{ entries, ids }`: the listed entries and Obsidian's plugin ids, each null when it could not be read. */
export async function loadHub(api) {
	const [index, ids] = await Promise.all([
		json(api, "index.json", (v) => v?.version === 1 && Array.isArray(v.entries)),
		json(api, "community-ids.json", Array.isArray),
	]);
	return { entries: index?.entries ?? null, ids: ids ? new Set(ids) : null };
}

/** `loading`, `unreadable`, `none`, `listed`, `newer` or `retired`; `hub` is null while it loads. */
export function statusOf(hub, listed, version) {
	if (!hub) return "loading";
	if (!hub.entries) return "unreadable";
	if (!listed) return "none";
	if (listed.deprecated) return "retired";
	if (version && listed.version && compareVersions(version, listed.version) > 0) return "newer";
	return "listed";
}

export const isListed = (status) => status === "listed" || status === "newer" || status === "retired";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The status line: `{ tone, text }`. */
export function statusLine(status, { listed, version, findings }) {
	if (status === "loading") return { tone: "info", text: "Checking the Hub…" };
	if (status === "unreadable") return { tone: "warning", text: "Could not check whether this is listed. The checks below still work." };
	if (status === "retired") return { tone: "warning", text: "Retired: its author no longer offers it." };
	if (status === "none") {
		const fails = findings.filter((f) => f.level === "fail").length;
		if (fails) return { tone: "danger", text: `Not listed · ${plural(fails, "check")} to fix before you can submit` };
		return { tone: "warning", text: `Not listed · Ready to submit${findings.length ? `, ${plural(findings.length, "warning")}` : ""}` };
	}
	const at = `Listed${listed.version ? ` at ${listed.version}` : ""} by ${listed.author}`;
	if (status === "listed") return { tone: "success", text: at };
	const next = listed.path === undefined ? "Publish a GitHub release" : "Merge it";
	return { tone: "info", text: `${at} · your folder is ${version}. ${next} and the Hub picks it up overnight.` };
}
