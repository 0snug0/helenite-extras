// One meeting note, read in the app (the route's `path`, with `view: "meeting"`): who was there, then the note broken
// into its sections, with what you owe, what was settled and what is still open pulled to the top. An outline on the
// side jumps between sections; each sub-section folds. The markdown note itself is one button away.
import { useEffect, useMemo, useState } from "preact/hooks";
import { badge, card, emptyState, errorState, loadingState, statTiles } from "../ui-kit.js";
import { Kit, NoteLink, actionButton, useApp } from "../ui.jsx";
import { dateLabel, dayOf } from "../lib/dates.js";
import { countItems, attendeeOf, parseMeeting } from "../lib/meetingview.js";
import { meetingTitle } from "../lib/meetings.js";

const first = (v) => (Array.isArray(v) ? v[0] : v);
const text = (v) => String(first(v) ?? "").trim();
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => String(x).trim()).filter(Boolean);

function Inline({ api, tokens, resolve }) {
	return tokens.map((t, i) => {
		if (t.t === "bold") return <strong key={i}><Inline api={api} tokens={t.children} resolve={resolve} /></strong>;
		if (t.t === "italic") return <em key={i}><Inline api={api} tokens={t.children} resolve={resolve} /></em>;
		if (t.t === "code") return <code key={i}>{t.text}</code>;
		if (t.t === "ext") return <a key={i} class="home-link" role="link" tabIndex={0} title={t.url} onClick={(e) => { e.preventDefault(); api.workspace.openUrl(t.url); }}>{t.text}</a>;
		if (t.t === "link") {
			const path = resolve(t.target);
			return path ? <NoteLink key={i} api={api} path={path}>{t.text}</NoteLink> : <span key={i}>{t.text}</span>;
		}
		return <span key={i}>{t.text}</span>;
	});
}

function Blocks({ api, blocks, resolve }) {
	return blocks.map((b, i) => (b.type === "list"
		? <ul key={i}>{b.items.map((it, j) => <li key={j}><Inline api={api} tokens={it} resolve={resolve} /></li>)}</ul>
		: b.type === "h"
			? <h5 key={i}><Inline api={api} tokens={b.inline} resolve={resolve} /></h5>
			: <p key={i}><Inline api={api} tokens={b.inline} resolve={resolve} /></p>));
}

const TONE_LABEL = { action: "Action items", decision: "Decisions", watch: "Open" };

// hel-ignore control: an outline entry is a text link that scrolls to a section, not an action button
const Jump = ({ cls, onGo, children }) => <button type="button" class={cls} onClick={onGo}>{children}</button>;

export default function Meeting() {
	const { api, s, route, go, data } = useApp();
	const { meetings, accounts } = data;
	const path = String(route.path ?? "");
	const note = meetings.notes.find((n) => n.path === path) ?? null;
	const [body, setBody] = useState({ path: "", text: null, error: null });

	useEffect(() => {
		if (!path) return undefined;
		let on = true;
		api.vault.read(path).then((t) => on && setBody({ path, text: t, error: null }), (error) => on && setBody({ path, text: null, error }));
		return () => { on = false; };
	}, [api, path, note?.mtime]);

	const names = useMemo(() => {
		const m = new Map();
		for (const n of [...accounts.notes, ...meetings.notes]) if (!m.has(n.basename.toLowerCase())) m.set(n.basename.toLowerCase(), n.path);
		return m;
	}, [accounts.notes, meetings.notes]);
	const resolve = (target) => names.get(target.split("/").pop().replace(/\.md$/, "").toLowerCase()) ?? "";

	const ready = body.path === path && body.text !== null;
	const sections = useMemo(() => (ready ? parseMeeting(body.text) : []), [ready, body.text]);
	const fm = note?.fm ?? {};
	const account = text(fm[s.accountField]);
	const date = dayOf(fm[s.meetingDateField]);
	const title = note ? meetingTitle(note, s) : path.split("/").pop().replace(/\.md$/, "");
	const people = list(fm.Attendees).map((e) => attendeeOf(e));
	const shown = sections.filter((x) => x.id !== "attendees" && x.id !== "salesforce-context");
	const sfSection = sections.find((x) => x.id === "salesforce-context");
	const subs = shown.flatMap((x) => x.subs);
	const tones = { action: subs.filter((u) => u.tone === "action"), decision: subs.filter((u) => u.tone === "decision"), watch: subs.filter((u) => u.tone === "watch") };

	const jump = (id) => document.getElementById(`note-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
	const openNote = () => api.workspace.openNote(path);
	const back = () => (account ? go({ page: "customers", range: route.range === "month" ? "month" : "week", view: "account", account }) : go({ page: "customers", range: "week" }));

	const drawHead = (el) => {
		const c = card(el, { title, icon: "file-text" });
		actionButton(c.head, { text: account ? account : "All customers", icon: "arrow-left", onClick: back });
		actionButton(c.head, { text: "Open markdown", onClick: openNote });
		const tags = c.body.ownerDocument.createElement("div");
		tags.classList.add("home-cust-badges");
		c.body.append(tags);
		if (date) badge(tags, dateLabel(date), "accent");
		if (account) badge(tags, account);
		const type = text(fm["SF-Account-Type"]);
		if (type) badge(tags, type);
		if (!people.length) return;
		const row = c.body.ownerDocument.createElement("div");
		row.classList.add("home-note-people");
		c.body.append(row);
		for (const p of people) {
			const chip = badge(row, p.name, p.internal ? "default" : "accent");
			chip.title = p.email;
		}
	};

	const drawGlance = (el) => {
		const tiles = Object.entries(tones).filter(([, v]) => v.length).map(([k, v]) => ({
			value: String(v.reduce((n, u) => n + countItems(u.blocks), 0) || v.length),
			label: TONE_LABEL[k].toLowerCase(),
			onClick: () => jump(v[0].id),
		}));
		if (tiles.length) statTiles(el, tiles);
	};

	const drawState = (el) => {
		if (!path) { emptyState(el, "No meeting selected.", { variant: "inline" }); return; }
		if (body.error && body.path === path) { errorState(el, `Could not read ${path}`, undefined, { variant: "inline" }); return; }
		if (!ready) { loadingState(el, "Reading the meeting…"); return; }
		if (!shown.length && !sfSection) emptyState(el, "This note has no sections yet.", { variant: "inline" });
	};

	return (
		<div class="home-page">
			<Kit draw={drawHead} deps={[title, account, date, path, note?.mtime]} />
			<Kit draw={drawState} deps={[path, body, ready, shown.length]} />
			{ready && (shown.length > 0 || sfSection) && (
				<>
					<Kit draw={drawGlance} deps={[sections]} />
					<div class="home-note">
						<nav class="home-note-outline" aria-label="Sections">
							{shown.map((x) => (
								<div key={x.id}>
									<Jump cls="home-note-nav" onGo={() => jump(x.id)}>{x.title}</Jump>
									{x.subs.map((u) => <Jump key={u.id} cls={`home-note-nav is-sub${u.tone ? ` tone-${u.tone}` : ""}`} onGo={() => jump(u.id)}>{u.title}</Jump>)}
								</div>
							))}
							{sfSection && <Jump cls="home-note-nav" onGo={() => jump(sfSection.id)}>{sfSection.title}</Jump>}
						</nav>
						<div class="home-note-main">
							{[...shown, ...(sfSection ? [sfSection] : [])].map((x) => (
								<section key={x.id} id={`note-${x.id}`} class="home-note-sec">
									<h3>{x.title}</h3>
									{x.intro.length > 0 && <div class="home-prose"><Blocks api={api} blocks={x.intro} resolve={resolve} /></div>}
									{x.subs.map((u) => (
										<details key={u.id} id={`note-${u.id}`} class={`home-note-sub${u.tone ? ` tone-${u.tone}` : ""}`} open>
											<summary><span>{u.title}</span><span class="home-note-count">{countItems(u.blocks) || ""}</span></summary>
											<div class="home-prose"><Blocks api={api} blocks={u.blocks} resolve={resolve} /></div>
										</details>
									))}
								</section>
							))}
						</div>
					</div>
				</>
			)}
		</div>
	);
}
