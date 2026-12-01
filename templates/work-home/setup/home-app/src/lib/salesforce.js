// The Salesforce block the meeting exporter writes into a meeting note: lines like
// "- **Opportunity:** [Name](url) · 2 Discovery (open) · close 2027-05-05 · owner Sam".
const plain = (s) => String(s).replace(/[*_`]/g, "").trim();
const LINK = /\[([^\]]+)\]\((https?:[^)\s]+)\)/;

/** The lines of a note's Salesforce block: `[{ label, name, url, rest }]` (`rest` is the text after the link). */
export function salesforceBlock(body) {
	const m = /<!-- BEGIN SALESFORCE -->([\s\S]*?)<!-- END SALESFORCE -->/.exec(String(body ?? ""));
	if (!m) return [];
	const out = [];
	for (const line of m[1].split(/\r?\n/)) {
		const l = /^\s*-\s+\*\*([^:*]+):\*\*\s*(.*)$/.exec(line);
		if (!l) continue;
		const link = LINK.exec(l[2]);
		const rest = l[2].replace(LINK, "").replace(/^\s*·\s*/, "").split("·").map(plain).filter(Boolean).join(" · ");
		out.push({ label: l[1].trim(), name: link ? link[1] : plain(l[2].split("·")[0]), url: link ? link[2] : "", rest: link ? rest : plain(l[2].split("·").slice(1).join("·")) });
	}
	return out;
}
