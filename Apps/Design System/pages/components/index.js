// Components page: every ui-kit part live, above the code that draws it. The code can be edited: Run imports it as a
// blob: module (app.md declares `code: true`, which allows that) and draws the preview again. Nothing runs on typing:
// demos open notices and modals, and a half-typed loop would hang the frame.
import * as kit from "../../vendor/ui-kit.js";
import { SECTIONS } from "../../sections.js";

const SAVED = "components:section";
// The one line `wrap` puts above the edited code, so an error's line is the editor's line plus this.
const HEAD_LINES = 1;
const wrap = (code) => `export default async (ui, el) => {\n${code}\n}`;

export default function components(host, { store, params, onSection }) {
	const indexOf = (id) => SECTIONS.findIndex((s) => s.id === id);
	const bar = kit.toolbar(host, { label: "Components" });
	const pick = kit.dropdown(bar, {
		label: "Component",
		options: SECTIONS.map((s) => ({ value: s.id, text: s.title })),
		onChange: (id) => show(id),
	});
	const prev = kit.button(bar, { text: "Previous", onClick: () => show(SECTIONS[index - 1].id) });
	const next = kit.button(bar, { text: "Next", onClick: () => show(SECTIONS[index + 1].id) });
	const main = host.createDiv();

	let index = 0;
	let shown = false;
	// Section id -> { draft, ran }: what is in the editor and what was last run, kept while the app is open.
	const edits = new Map();
	// The preview on screen, and a count of what was asked to be drawn: a run overtaken while importing draws nothing.
	let current = null;
	let latest = 0;

	function show(id) {
		shown = true;
		index = Math.max(0, indexOf(id));
		const s = SECTIONS[index];
		pick.setValue(s.id);
		prev.setDisabled(index === 0);
		next.setDisabled(index === SECTIONS.length - 1);
		main.empty();
		current = null;
		latest++;
		const card = kit.card(main, { title: s.title });
		const stage = card.body.createDiv();

		const edit = edits.get(s.id) ?? { draft: s.code, ran: null };
		edits.set(s.id, edit);

		const panel = kit.disclosure(card.body, { title: "Code", open: true, compact: true });
		const box = kit.textInput(panel.body, {
			multiline: true,
			code: true,
			label: `Code for ${s.title}`,
			rows: Math.min(s.code.split("\n").length + 1, 24),
			value: edit.draft,
			onInput: (v) => {
				edit.draft = v;
				sync();
			},
		});
		const actions = kit.toolbar(panel.body, { label: "Code actions" });
		const run = () => {
			edit.ran = edit.draft;
			sync();
			runEdited(stage, s, edit.ran);
		};
		kit.button(actions, { text: "Run", variant: "primary", onClick: run });
		const reset = kit.button(actions, {
			text: "Reset",
			onClick: () => {
				edit.draft = box.value = s.code;
				edit.ran = null;
				runOriginal(stage, s);
				sync();
			},
		});
		kit.statusText(actions, "⌘ or Ctrl + Enter runs the code");
		box.addEventListener("keydown", (e) => {
			if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || e.isComposing) return;
			e.preventDefault();
			run();
		});
		function sync() {
			reset.setDisabled(edit.draft === s.code && edit.ran === null);
		}
		sync();

		if (edit.ran === null) runOriginal(stage, s);
		else runEdited(stage, s, edit.ran);
		Promise.resolve(store?.set(SAVED, s.id)).catch(() => {});
		onSection?.(s.id);
	}

	/** A fresh, empty preview in the stage: a muted card; a `row` demo (buttons, badges) draws into a toolbar in it, so it wraps with gaps. */
	function preview(stage, s) {
		stage.empty();
		const c = kit.card(stage, { tone: "muted", compact: true });
		const el = s.row ? kit.toolbar(c.body, { label: "Preview" }) : c.body;
		let shownError = null;
		const view = {
			el,
			url: null,
			// One error at a time, above whatever the code had drawn before it failed.
			fail(e) {
				shownError?.el.remove();
				shownError = kit.callout(c.body, { tone: "danger", text: describe(e, view.url), live: true });
				c.body.prepend(shownError.el);
			},
		};
		current = view;
		return view;
	}

	function runOriginal(stage, s) {
		latest++;
		const view = preview(stage, s);
		try {
			s.run(kit, view.el);
		} catch (e) {
			view.fail(e);
		}
	}

	// The old preview stays until the module is imported, so the page does not jump under the editor.
	async function runEdited(stage, s, code) {
		const turn = ++latest;
		const url = URL.createObjectURL(new Blob([wrap(code)], { type: "text/javascript" }));
		let mod = null;
		let broken = null;
		try {
			mod = await import(url);
		} catch (e) {
			broken = { e };
		} finally {
			URL.revokeObjectURL(url);
		}
		if (turn !== latest) return;
		const view = preview(stage, s);
		view.url = url;
		if (broken) return view.fail(broken.e);
		try {
			await mod.default(kit, view.el);
		} catch (e) {
			view.fail(e);
		}
	}

	// What the edited code throws later, from a click handler or a promise nobody awaited, shows in its preview too. It
	// is known by the module's URL in the stack, so a thrown string (no stack) only reaches the console.
	const late = (e, from) => {
		if (current?.url && from.includes(current.url)) current.fail(e);
	};
	const onError = (e) => late(e.error ?? e.message, `${e.filename ?? ""} ${e.error?.stack ?? ""}`);
	const onRejection = (e) => late(e.reason, String(e.reason?.stack ?? ""));
	window.addEventListener("error", onError);
	window.addEventListener("unhandledrejection", onRejection);
	// A ui-kit button catches its async onClick's rejection and only logs it.
	const log = console.error;
	const logAndShow = (...args) => {
		log(...args);
		for (const a of args) late(a, String(a?.stack ?? ""));
	};
	console.error = logAndShow;

	if (indexOf(params.section) >= 0) show(params.section);
	else {
		Promise.resolve(store?.get(SAVED))
			.catch(() => null)
			.then((saved) => {
				if (!shown) show(saved);
			});
	}

	return {
		navigate: (p) => {
			if (indexOf(p.section) >= 0) show(p.section);
		},
		destroy: () => {
			current = null;
			latest++;
			window.removeEventListener("error", onError);
			window.removeEventListener("unhandledrejection", onRejection);
			if (console.error === logAndShow) console.error = log;
		},
	};
}

/** "TypeError: x is not a function (line 3)". The line is the editor's, when the stack names the edited module. */
function describe(e, url) {
	const text = e?.message ? `${e.name}: ${e.message}` : String(e);
	const stack = String(e?.stack ?? "");
	const at = url ? stack.indexOf(`${url}:`) : -1;
	const line = at < 0 ? 0 : parseInt(stack.slice(at + url.length + 1), 10) - HEAD_LINES;
	return line > 0 ? `${text} (line ${line})` : text;
}
