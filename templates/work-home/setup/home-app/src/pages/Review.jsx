// Review: the weekly review note's Summary section (the latest, or the week in the route's `week`), drawn from its
// markdown as plain DOM, with its wikilinks opening notes, and the earlier weeks to step back through.
import { useEffect, useMemo, useState } from "preact/hooks";
import { card, emptyState, errorState, listRow, loadingState, notice, sectionHeading } from "../ui-kit.js";
import { Kit, NoteLink, actionButton, useApp } from "../ui.jsx";
import { addDays, isoWeek } from "../lib/dates.js";
import { blocks, section } from "../lib/markdown.js";

const WEEK = /^\d{4}-W\d{2}$/;

function Inline({ api, tokens, resolve }) {
	return tokens.map((t, i) => {
		if (t.t === "bold") return <strong key={i}><Inline api={api} tokens={t.children} resolve={resolve} /></strong>;
		if (t.t === "italic") return <em key={i}><Inline api={api} tokens={t.children} resolve={resolve} /></em>;
		if (t.t === "code") return <code key={i}>{t.text}</code>;
		if (t.t === "link") {
			const path = resolve(t.target);
			return path ? <NoteLink key={i} api={api} path={path}>{t.text}</NoteLink> : <span key={i}>{t.text}</span>;
		}
		return <span key={i}>{t.text}</span>;
	});
}

export default function Review() {
	const { api, s, route, go, data, requests } = useApp();
	const { reviews, meetings, accounts } = data;
	const weeks = useMemo(() => reviews.notes.filter((n) => WEEK.test(n.basename)).sort((a, b) => b.basename.localeCompare(a.basename)), [reviews.notes]);
	const shown = weeks.find((n) => n.basename === route.week) ?? weeks[0] ?? null;
	const [body, setBody] = useState({ path: "", text: null, error: null });

	useEffect(() => {
		if (!shown) return undefined;
		let on = true;
		api.vault.read(shown.path).then((text) => on && setBody({ path: shown.path, text, error: null }), (error) => on && setBody({ path: shown.path, text: null, error }));
		return () => { on = false; };
	}, [api, shown?.path, shown?.mtime]); // eslint-disable-line react-hooks/exhaustive-deps

	// Wikilinks resolve by file name over the notes the app already reads (accounts, meetings, reviews).
	const names = useMemo(() => {
		const m = new Map();
		for (const n of [...accounts.notes, ...meetings.notes, ...reviews.notes]) if (!m.has(n.basename.toLowerCase())) m.set(n.basename.toLowerCase(), n.path);
		return m;
	}, [accounts.notes, meetings.notes, reviews.notes]);
	const resolve = (target) => names.get(target.split("/").pop().replace(/\.md$/, "").toLowerCase()) ?? "";

	const summarize = (path) => requests.run(`summarize:${path}`, "summarize", { path }, {
		label: "Summarize", done: () => { notice("Review written", { kind: "success" }); reviews.refresh(); },
	});
	const lastWeekPath = `${s.reviewsFolder.replace(/\/+$/, "")}/${isoWeek(addDays(new Date(), -7))}.md`;

	const drawHead = (el) => {
		const h = sectionHeading(el, { title: shown ? `Weekly review · ${shown.basename}` : "Weekly review", level: 2 });
		if (shown) actionButton(h.actions, { text: "Open note", onClick: () => api.workspace.openNote(shown.path) });
		const target = shown?.path ?? lastWeekPath;
		actionButton(h.actions, { text: shown ? "Summarize again" : "Write last week's review", busyText: "Writing…", busy: requests.busy.has(`summarize:${target}`), onClick: () => summarize(target) });
	};

	const drawState = (el) => {
		if (reviews.loading) { loadingState(el, "Reading reviews…"); return; }
		if (reviews.error) { errorState(el, `Could not read ${s.reviewsFolder}: ${reviews.error.message ?? reviews.error}`, reviews.refresh); return; }
		if (!shown) { emptyState(el, `No weekly review yet: notes named like 2026-W48 in ${s.reviewsFolder} show here.`); return; }
		if (body.error && body.path === shown.path) errorState(el, `Could not read ${shown.path}`, reviews.refresh);
		else if (body.text === null || body.path !== shown.path) loadingState(el, "Reading the review…");
	};

	const drawEarlier = (el) => {
		const others = weeks.filter((n) => n !== shown).slice(0, 12);
		if (!others.length) return;
		const c = card(el, { title: "Earlier weeks", icon: "history" });
		for (const n of others) listRow(c.body, { title: n.basename, chevron: true, onClick: () => go({ page: "review", week: n.basename }) });
	};

	const ready = shown && body.path === shown.path && body.text !== null;
	const summary = ready ? blocks(section(body.text, s.reviewSection)) : [];

	return (
		<div class="home-page">
			<Kit draw={drawHead} deps={[shown?.path, requests.busy, lastWeekPath]} />
			<Kit draw={drawState} deps={[reviews.loading, reviews.error, shown?.path, body]} />
			{ready && (summary.length
				? (
					<div class="home-prose">
						{summary.map((b, i) => (b.type === "list"
							? <ul key={i}>{b.items.map((it, j) => <li key={j}><Inline api={api} tokens={it} resolve={resolve} /></li>)}</ul>
							: b.type === "h"
								? <h4 key={i}><Inline api={api} tokens={b.inline} resolve={resolve} /></h4>
								: <p key={i}><Inline api={api} tokens={b.inline} resolve={resolve} /></p>))}
					</div>
				)
				: <Kit draw={(el) => emptyState(el, `This review has no ${s.reviewSection} section.`, { variant: "inline" })} deps={[s.reviewSection]} />)}
			<Kit draw={drawEarlier} deps={[weeks, shown]} />
		</div>
	);
}
