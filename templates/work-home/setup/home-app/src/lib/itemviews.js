// The Follow-ups and Inbox item views, drawn into a host element with kit parts:
//  - followSplit: drafts in a list on the left (overdue ones red, an X to dismiss each), the chosen one on the right
//    (badges, To/Cc, source, why, attachments to gather, the editable draft and its actions).
//  - inboxSplit: the same shape for emails to triage (priority dot, an X to dismiss, preview and Reply/Archive/Spam).
//  - triage: one email at a time with keys, reached from the Inbox's "Review one by one".
// The chosen item is in the route (`item`, a hash of the note's path), so Back and Forward step through the list.
// Each view returns a cleanup that removes its key listener.
import { badge, button, card, copyText, notice, renderIcon, statusDot } from "../ui-kit.js";
import { brandIcon } from "./brand.js";
import { dayLabel } from "./dates.js";
import { bullets, hue, initials, linkify, paragraphs, person, thread } from "./emailthread.js";
import { linksOf } from "./emaillinks.js";
import { draftMessage } from "./lists.js";

export const TONE = { high: "danger", medium: "warning", low: "default" };
export const ACTIONS = [
	{ status: "archived", text: "Archive", icon: "archive", done: "Archived" },
	{ status: "spam", text: "Spam", icon: "shield-alert", done: "Marked as spam" },
	{ status: "dismissed", text: "Dismiss", icon: "x", done: "Dismissed" },
];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const when = (ms) => (Number.isFinite(ms) && ms ? new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");

const el = (parent, tag, classes = [], text) => {
	const node = parent.ownerDocument.createElement(tag);
	if (classes.length) node.classList.add(...classes);
	if (text !== undefined) node.textContent = text;
	parent.appendChild(node);
	return node;
};
const text = (v) => String(Array.isArray(v) ? v[0] ?? "" : v ?? "").trim();
const lower = (v) => text(v).toLowerCase();

/** A short stable id for a note path, used in the route's `item`. */
export const itemId = (path) => {
	let h = 5381;
	for (const c of String(path)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
	return `n${h.toString(36)}`;
};
const fm = (note, ...keys) => {
	for (const k of keys) {
		const v = note?.fm?.[k] ?? note?.fm?.[k.toLowerCase()];
		if (v != null && v !== "") return v;
	}
	return "";
};
const list = (v) => (Array.isArray(v) ? v.map(String).filter(Boolean) : v ? [String(v)] : []);
/** A note's text without frontmatter, the generated header block and HTML comments (the message of a chat draft wins). */
const readable = (raw) => draftMessage(raw) || String(raw ?? "")
	.replace(/^---\n[\s\S]*?\n---\n?/, "")
	.replace(/<!--\s*BEGIN [A-Z ]*HEADER\s*-->[\s\S]*?<!--\s*END [A-Z ]*HEADER\s*-->/g, "")
	.replace(/<!--[\s\S]*?-->/g, "")
	.replace(/^# .*\n/, "")
	.trim();
/** An email note's text without its drafted reply (the block, its heading and the dataview fence), for the Email card. */
const withoutReply = (raw) => readable(String(raw ?? "")
	.replace(/## Recommended Response[\s\S]*?<!--\s*END [A-Z ]*?(?:MESSAGE|REPLY)\s*-->\s*(```dataviewjs[\s\S]*?```)?/, "")
	.replace(/<!--\s*BEGIN [A-Z ]*?(?:MESSAGE|REPLY)\s*-->[\s\S]*?<!--\s*END [A-Z ]*?(?:MESSAGE|REPLY)\s*-->/, ""));
const daysUntil = (due) => {
	if (!due) return null;
	const d = new Date(`${due}T00:00:00`);
	return Number.isNaN(d.getTime()) ? null : Math.round((d - new Date().setHours(0, 0, 0, 0)) / 864e5);
};
const dueText = (due) => {
	const n = daysUntil(due);
	if (n === null) return "";
	return n < 0 ? `${dayLabel(due)} · ${-n} day${n === -1 ? "" : "s"} overdue` : n === 0 ? `${dayLabel(due)} · today` : `${dayLabel(due)} · in ${n} day${n === 1 ? "" : "s"}`;
};
const typing = (e) => { const t = e.target; return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable); };
const field = (parent, label, value) => {
	if (!value) return null;
	const f = el(parent, "div", ["hx-field"]);
	el(f, "span", ["hx-field-label"], label);
	el(f, "span", ["hx-field-value"], value);
	return f;
};
const mailUrl = (note, to, cc, subject, body) => {
	const url = text(fm(note, "Gmail-Url"));
	if (url) return url;
	const q = new URLSearchParams({ view: "cm", fs: "1", to: to.join(","), su: subject, body });
	if (cc.length) q.set("cc", cc.join(","));
	return `https://mail.google.com/mail/?${q}`;
};
const listKeys = (ids, cur, route) => {
	const onKey = (ev) => {
		if (typing(ev) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
		if ((ev.key === "j" || ev.key === "ArrowDown") && cur < ids.length - 1) { ev.preventDefault(); route({ item: ids[cur + 1] }); }
		else if ((ev.key === "k" || ev.key === "ArrowUp") && cur > 0) { ev.preventDefault(); route({ item: ids[cur - 1] }); }
	};
	document.addEventListener("keydown", onKey);
	return onKey;
};

/** One list row: icon, title, sub line, an X that dismisses. Returns the row element. */
function listRow(parent, { active, overdue, drawIcon, title, sub, label, onSelect, onDismiss }) {
	const b = el(parent, "div", active ? ["hx-row", "is-active"] : ["hx-row"]);
	b.tabIndex = 0;
	b.setAttribute("role", "button");
	b.onkeydown = (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target === b) { ev.preventDefault(); onSelect(); } };
	drawIcon(el(b, "span", ["hx-row-icon"]));
	const tx = el(b, "span", ["hx-row-text"]);
	el(tx, "span", ["hx-row-title"], title);
	el(tx, "span", ["hx-row-sub"], sub);
	if (overdue) b.classList.add("is-overdue");
	const x = el(b, "button", ["hx-row-x"]);
	renderIcon(x, "x");
	x.title = "Dismiss";
	x.setAttribute("aria-label", `Dismiss ${label}`);
	x.onclick = (ev) => { ev.stopPropagation(); onDismiss(); };
	b.onclick = (ev) => { if (!ev.target.closest(".hx-row-x")) onSelect(); };
	return b;
}

/** Follow-up drafts: `{ api, s, rows, byPath, itemId, kind, go, refresh }`. */
export function followSplit(host, o) {
	const { api, s, rows: all, byPath, itemId: want, kind, go, refresh } = o;
	const rows = kind === "email" || kind === "chat" ? all.filter((r) => r.kind === kind) : all;
	const ids = rows.map((r) => itemId(r.path));
	const cur = Math.max(0, ids.indexOf(want));
	let alive = true;
	const route = (patch) => go({ page: "followups", kind, item: ids[cur] ?? "", ...patch });
	const root = el(host, "div", ["hx-split"]);
	const side = el(root, "div", ["hx-side"]);
	const main = el(root, "div", ["hx-main"]);
	const tabs = el(side, "div", ["hx-tabs"]);
	for (const [k, label] of [["all", "All"], ["email", "Email"], ["chat", s.chatLabel || "Chat"]]) {
		const n = k === "all" ? all.length : all.filter((r) => r.kind === k).length;
		const b = el(tabs, "button", k === (kind === "email" || kind === "chat" ? kind : "all") ? ["hx-tab", "is-active"] : ["hx-tab"], `${label} ${n}`);
		b.onclick = () => go({ page: "followups", kind: k });
	}
	const listEl = el(side, "div", ["hx-rowlist"]);
	rows.forEach((r, i) => {
		listRow(listEl, {
			active: i === cur, overdue: r.due && daysUntil(r.due) < 0, label: r.title, title: r.title,
			sub: [r.to, r.due ? dayLabel(r.due) : ""].filter(Boolean).join(" · "),
			drawIcon: (ic) => { if (!brandIcon(ic, r.kind, s.chatLabel)) renderIcon(ic, r.kind === "email" ? "mail" : "message-square"); },
			onSelect: () => route({ item: ids[i] }),
			onDismiss: async () => {
				try {
					if (i === cur && (ids[i + 1] || ids[i - 1])) route({ item: ids[i + 1] ?? ids[i - 1] });
					await api.notes.update(r.path, { [s.statusField]: "dismissed" });
					notice(`Dismissed: ${r.title}`, { kind: "success" });
					refresh();
				} catch (err) { notice(`Could not dismiss the follow-up: ${err?.message ?? err}`, { kind: "error" }); }
			},
		});
	});
	const onKey = listKeys(ids, cur, route);
	const cleanup = () => { alive = false; document.removeEventListener("keydown", onKey); };
	const r = rows[cur];
	if (!r) { el(main, "div", ["hx-empty"], "No follow-ups waiting to be sent."); return cleanup; }

	const note = byPath.get(r.path);
	const email = r.kind === "email";
	const priority = lower(fm(note, "Priority"));
	const account = text(fm(note, "Account"));
	const to = email ? list(fm(note, "Reply-To")) : [r.to].filter(Boolean);
	const cc = email ? list(fm(note, "Reply-Cc")) : [];
	const who = text(fm(note, "Recipient-Name"));
	const head = el(main, "div", ["hx-head"]);
	el(head, "h2", ["hx-title"], r.title);
	const badges = el(head, "div", ["hx-badges"]);
	badge(badges, email ? "Email" : s.chatLabel || "Chat", email ? "accent" : "default");
	if (priority) badge(badges, `${cap(priority)} priority`, priority === "high" ? "danger" : "default");
	if (r.due) badge(badges, dueText(r.due), daysUntil(r.due) < 0 ? "danger" : "default");
	if (account) badge(badges, account);
	const facts = el(main, "div", ["hx-facts"]);
	field(facts, "To", [who, to.join(", ")].filter(Boolean).join(" · "));
	field(facts, "Cc", cc.join(", "));
	const reason = text(fm(note, "Reason"));
	const srcPath = text(fm(note, "Source-Note"));
	const srcTask = text(fm(note, "Source-Task"));
	const srcDate = text(fm(note, "Source-Date"));
	if (srcPath || srcTask) {
		const c = fcard(main, { title: "Source", icon: "calendar", compact: true });
		if (srcPath) {
			const a = el(c.body, "a", ["home-link"], srcPath.split("/").pop().replace(/\.md$/, "") + (srcDate ? ` · ${srcDate}` : ""));
			a.onclick = (ev) => { ev.preventDefault(); api.workspace.openNote(srcPath); };
		}
		if (srcTask) el(c.body, "div", ["hx-muted"], `Task: ${srcTask}`);
	}
	if (reason) el(fcard(main, { title: "Why it needs you", icon: "info", compact: true }).body, "div", [], reason);
	const attach = list(fm(note, "Attach-Before-Send"));
	if (attach.length) {
		const c = fcard(main, { title: "Attach before sending", icon: "paperclip", compact: true });
		for (const a of attach) {
			const l = el(c.body, "label", ["hx-check"]);
			el(l, "input", []).type = "checkbox";
			el(l, "span", [], a);
		}
	}
	const dc = fcard(main, { title: "Draft", icon: "pencil", compact: true });
	const ta = el(dc.body, "textarea", ["hx-draft"]);
	ta.rows = 10;
	ta.placeholder = "Reading the draft…";
	api.vault.read(r.path).then((raw) => { if (alive) { ta.value = readable(raw); ta.placeholder = "No draft text in this note yet."; } }, () => { if (alive) ta.placeholder = "Could not read the draft."; });
	const bar = el(main, "div", ["hx-actions"]);
	const left = el(bar, "div", ["hx-actions-left"]);
	const right = el(bar, "div", ["hx-actions-right"]);
	const done = async (status, msg) => {
		try {
			await api.notes.update(r.path, { [s.statusField]: status });
			notice(`${msg}: ${r.title}`, { kind: "success" });
			refresh();
		} catch (err) { notice(`Could not update the follow-up: ${err?.message ?? err}`, { kind: "error" }); }
	};
	button(left, { text: "Copy draft", variant: "primary", icon: "copy", onClick: () => (ta.value ? copyText(ta.value) : notice("This draft has no text yet.")) });
	if (email && api.workspace.openUrl) button(left, { text: "Open in Gmail", icon: "mail", onClick: () => api.workspace.openUrl(mailUrl(note, to, cc, text(fm(note, "Subject")) || r.title, ta.value)) });
	button(left, { text: "Open note", icon: "file-text", onClick: () => api.workspace.openNote(r.path) });
	button(right, { text: "Mark sent", icon: "check", onClick: () => done("sent", "Marked sent") });
	button(right, { text: "Dismiss", icon: "x", onClick: () => done("dismissed", "Dismissed") });
	el(main, "div", ["hx-hint"], "J / K or arrow keys move between follow-ups.");
	return cleanup;
}


/** Text with links drawn as anchors (opened through the host when it can). */
function drawRich(parent, str, api) {
	for (const p of linkify(str)) {
		if (!p.href) { parent.appendChild(parent.ownerDocument.createTextNode(p.text)); continue; }
		const a = el(parent, "a", ["home-link"], p.text);
		a.href = p.href;
		a.onclick = (ev) => { if (api.workspace.openUrl) { ev.preventDefault(); api.workspace.openUrl(p.href); } };
	}
}

/** Paragraphs of a mail body: text (single breaks kept), bullet lists and quoted blocks. */
function drawParas(parent, paras, api) {
	for (const p of paras) {
		if (p.list) { const ul = el(parent, "ul", ["hx-mail-list"]); for (const it of p.list) drawRich(el(ul, "li", []), it, api); }
		else drawRich(el(parent, "p", p.quote ? ["hx-mail-quote"] : []), p.text, api);
	}
}

/** A Gmail-style thread: one block per message (avatar, sender, recipients, date, body); only the newest is open. */
function drawThread(parent, msgs, api) {
	const last = msgs.length - 1;
	msgs.forEach((m, i) => {
		const box = el(parent, "div", i === last ? ["hx-msg", "is-open"] : ["hx-msg"]);
		const head = el(box, "div", ["hx-msg-head"]);
		head.tabIndex = 0;
		head.setAttribute("role", "button");
		const av = el(head, "span", ["hx-avatar"], initials(m.from.name));
		av.style.setProperty("--hue", String(hue(m.from.email || m.from.name)));
		const who = el(head, "div", ["hx-msg-who"]);
		const top = el(who, "div", ["hx-msg-top"]);
		el(top, "span", ["hx-msg-name"], m.from.name);
		if (m.from.email) el(top, "span", ["hx-msg-email"], `<${m.from.email}>`);
		el(top, "span", ["hx-msg-date"], m.date);
		const names = (xs) => xs.map((x) => x.name).join(", ");
		const line = el(who, "div", ["hx-msg-to"]);
		const snippet = m.paras.find((p) => p.text && !p.quote)?.text.replace(/\s+/g, " ") ?? "";
		line.dataset.to = ["to " + (names(m.to) || "me"), m.cc.length ? `cc ${names(m.cc)}` : ""].filter(Boolean).join(" · ");
		line.dataset.snippet = snippet.length > 110 ? `${snippet.slice(0, 110)}…` : snippet;
		const sync = () => { line.textContent = box.classList.contains("is-open") ? line.dataset.to : line.dataset.snippet; };
		sync();
		const toggle = () => { box.classList.toggle("is-open"); sync(); };
		head.onclick = toggle;
		head.onkeydown = (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target === head) { ev.preventDefault(); toggle(); } };
		drawParas(el(box, "div", ["hx-mail", "hx-msg-body"]), m.paras, api);
	});
}

const foldedCards = new Set(); // titles of folded cards: a card stays folded or open as you move between items

/** A card whose header toggles its body (chevron on the right, Enter/Space too); the state is kept per title. */
function fcard(parent, o) {
	const c = card(parent, o);
	const fold = el(c.head, "span", ["hx-fold"]);
	renderIcon(fold, "chevron-down");
	c.head.classList.add("hx-fold-head");
	c.head.tabIndex = 0;
	c.head.setAttribute("role", "button");
	const set = (on) => {
		if (on) foldedCards.add(o.title); else foldedCards.delete(o.title);
		c.el.classList.toggle("is-folded", on);
		c.head.setAttribute("aria-expanded", String(!on));
	};
	const toggle = () => set(!foldedCards.has(o.title));
	c.head.onclick = toggle;
	c.head.onkeydown = (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target === c.head) { ev.preventDefault(); toggle(); } };
	set(foldedCards.has(o.title));
	return c;
}

/** Emails to triage: `{ api, s, rows, byPath, itemId, status, go, act }`; `act(row, action)` sets a status. */
export function inboxSplit(host, o) {
	const { api, s, rows, byPath, itemId: want, status, go, act } = o;
	const ids = rows.map((r) => itemId(r.path));
	const cur = Math.max(0, ids.indexOf(want));
	let alive = true;
	const route = (patch) => go({ page: "inbox", status, item: ids[cur] ?? "", ...patch }, { replace: true });
	const dismiss = ACTIONS.find((a) => a.status === "dismissed");
	const root = el(host, "div", ["hx-split"]);
	const side = el(root, "div", ["hx-side"]);
	const main = el(root, "div", ["hx-main"]);
	const listEl = el(side, "div", ["hx-rowlist"]);
	rows.forEach((r, i) => {
		listRow(listEl, {
			active: i === cur, overdue: false, label: r.subject, title: r.subject,
			sub: [r.from, when(r.received)].filter(Boolean).join(" · "),
			drawIcon: (ic) => { if (r.priority) statusDot(ic, TONE[r.priority] ?? "default", `${cap(r.priority)} priority`); else if (!brandIcon(ic, "email", "")) renderIcon(ic, "mail"); },
			onSelect: () => route({ item: ids[i] }),
			onDismiss: async () => {
				if (i === cur && (ids[i + 1] || ids[i - 1])) route({ item: ids[i + 1] ?? ids[i - 1] });
				await act(r, dismiss);
			},
		});
	});
	const onKey = listKeys(ids, cur, route);
	const cleanup = () => { alive = false; document.removeEventListener("keydown", onKey); };
	const r = rows[cur];
	if (!r) { el(main, "div", ["hx-empty"], "Nothing to show."); return cleanup; }

	const note = byPath.get(r.path);
	const head = el(main, "div", ["hx-head"]);
	el(head, "h2", ["hx-title"], r.subject);
	const badges = el(head, "div", ["hx-badges"]);
	badge(badges, "Email", "accent");
	if (r.priority) badge(badges, `${cap(r.priority)} priority`, TONE[r.priority] ?? "default");
	if (r.status && r.status !== "open") badge(badges, cap(r.status));
	const facts = el(main, "div", ["hx-facts"]);
	field(facts, "From", r.from);
	field(facts, "Received", when(r.received));
	if (r.reason) el(fcard(main, { title: "Why it needs you", icon: "info", compact: true }).body, "div", [], r.reason);
	const sumHost = el(main, "div", []);
	const pv = el(main, "div", ["hx-thread"]);
	el(pv, "div", ["hx-muted"], "Reading the email…");
	const dcard = fcard(main, { title: "Drafted response", icon: "pencil", compact: true });
	dcard.el.hidden = true;
	const dv = el(dcard.body, "div", ["hx-mail"]);
	api.vault.read(r.path).then((raw) => {
		if (!alive) return;
		pv.textContent = "";
		const sum = bullets(raw, "SUMMARY"), todo = bullets(raw, "ACTIONS");
		if (sum.length || todo.length) {
			const c = fcard(sumHost, { title: "Summary", icon: "list", compact: true });
			for (const [label, items] of [["", sum], ["What to do", todo]]) {
				if (!items.length) continue;
				if (label) el(c.body, "div", ["hx-mail-label"], label);
				const ul = el(c.body, "ul", ["hx-mail-list"]);
				for (const it of items) drawRich(el(ul, "li", []), it, api);
			}
		}
		const links = linksOf(note?.fm, raw);
		if (links.length) {
			const c = fcard(sumHost, { title: "Where to go", icon: "external-link", compact: true });
			const row = el(c.body, "div", ["hx-actions-left"]);
			const iconOf = { gmail: "mail", attachment: "paperclip", calendar: "calendar" };
			for (const l of links) button(row, { text: l.label, icon: iconOf[l.kind] ?? "external-link", onClick: () => (api.workspace.openUrl ? api.workspace.openUrl(l.href) : copyText(l.href)) });
		}
		const msgs = thread(raw);
		if (msgs.length) drawThread(pv, msgs, api);
		else {
			const t = withoutReply(raw).replace(/\n{3,}/g, "\n\n");
			if (t) drawParas(el(pv, "div", ["hx-mail"]), paragraphs(t), api); else el(pv, "div", ["hx-muted"], "No preview text in this note.");
		}
		const d = draftMessage(raw);
		if (d) {
			const to = list(fm(note, "Reply-To")).map((x) => person(x).name).join(", ");
			if (to) el(dcard.body, "div", ["hx-mail-label"], `Reply to ${to}`);
			dcard.body.appendChild(dv);
			drawParas(dv, paragraphs(d), api);
			dcard.el.hidden = false;
		}
	}, () => { if (alive) pv.textContent = "Could not read the email."; });
	const reply = () => {
		const url = text(fm(note, "Gmail-Url"));
		if (url && api.workspace.openUrl) api.workspace.openUrl(url); else api.workspace.openNote(r.path);
	};
	const bar = el(main, "div", ["hx-actions"]);
	const left = el(bar, "div", ["hx-actions-left"]);
	button(left, { text: "Reply", variant: "primary", icon: "reply", onClick: reply });
	button(left, { text: "Open note", icon: "file-text", onClick: () => api.workspace.openNote(r.path) });
	for (const a of ACTIONS) if (r.status !== a.status) button(left, { text: a.text, icon: a.icon, onClick: () => act(r, a) });
	el(main, "div", ["hx-hint"], "J / K or arrow keys move between emails.");
	return cleanup;
}

/** One email at a time: `{ api, rows, byPath, idx, go, status, act, exit }`. */
export function triage(host, o) {
	const { api, rows, byPath, idx: want, go, status: st, act, exit } = o;
	let alive = true;
	const idx = Math.min(Math.max(0, want), Math.max(0, rows.length - 1));
	const to = (i) => go({ page: "inbox", view: "triage", status: st, i: String(Math.max(0, Math.min(rows.length - 1, i))) });
	const root = el(host, "div", ["hx-triage"]);
	const top = el(root, "div", ["hx-triage-top"]);
	if (!rows.length) {
		el(top, "span", ["hx-triage-count"], "Nothing left to triage");
		el(card(root, { title: "Inbox clear", icon: "check" }).body, "div", [], st === "open" ? "Nothing is waiting on you." : `No email is ${st}.`);
		button(top, { text: "Back to list", icon: "arrow-left", onClick: exit });
		return () => { alive = false; };
	}
	const r = rows[idx];
	const note = byPath.get(r.path);
	el(top, "span", ["hx-triage-count"], `Triage ${idx + 1} of ${rows.length}`);
	button(top, { text: "Back to list", icon: "arrow-left", onClick: exit });
	const c = card(root, { title: r.subject, icon: "mail" });
	const meta = el(c.body, "div", ["hx-badges"]);
	if (r.priority) statusDot(meta, TONE[r.priority] ?? "default", `${cap(r.priority)} priority`);
	if (r.received) el(meta, "span", ["hx-muted"], when(r.received));
	if (r.from) el(meta, "span", ["hx-muted"], `From: ${r.from}`);
	field(c.body, "Why it needs you", r.reason);
	const pv = el(c.body, "div", ["hx-preview"], "Reading the email…");
	api.vault.read(r.path).then((raw) => {
		if (!alive) return;
		const t = readable(raw).replace(/\n{3,}/g, "\n\n");
		pv.textContent = t ? (t.length > 1400 ? `${t.slice(0, 1400)}…` : t) : "No preview text in this note.";
	}, () => { if (alive) pv.textContent = "Could not read the email."; });
	const reply = () => {
		const url = text(fm(note, "Gmail-Url"));
		if (url && api.workspace.openUrl) api.workspace.openUrl(url); else api.workspace.openNote(r.path);
	};
	const item = (status) => ACTIONS.find((a) => a.status === status);
	const bar = el(root, "div", ["hx-actions"]);
	const left = el(bar, "div", ["hx-actions-left"]);
	const right = el(bar, "div", ["hx-actions-right"]);
	button(left, { text: "Reply", variant: "primary", icon: "reply", onClick: reply });
	button(left, { text: "Open note", icon: "file-text", onClick: () => api.workspace.openNote(r.path) });
	button(left, { text: "Archive", icon: "archive", onClick: () => act(r, item("archived")) });
	button(left, { text: "Spam", icon: "shield-alert", onClick: () => act(r, item("spam")) });
	button(left, { text: "Dismiss", icon: "x", onClick: () => act(r, item("dismissed")) });
	button(right, { icon: "chevron-left", variant: "icon", label: "Previous", onClick: () => to(idx - 1) });
	button(right, { text: "Skip", icon: "chevron-right", onClick: () => to(idx + 1) });
	el(root, "div", ["hx-hint"], "Keys: R reply, O open note, E archive, X spam, D dismiss, J next, K previous.");
	const onKey = (ev) => {
		if (typing(ev) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
		const map = { r: reply, o: () => api.workspace.openNote(r.path), e: () => act(r, item("archived")), x: () => act(r, item("spam")), d: () => act(r, item("dismissed")), j: () => to(idx + 1), k: () => to(idx - 1) };
		const fn = map[ev.key.toLowerCase()];
		if (fn) { ev.preventDefault(); fn(); }
	};
	document.addEventListener("keydown", onKey);
	return () => { alive = false; document.removeEventListener("keydown", onKey); };
}
