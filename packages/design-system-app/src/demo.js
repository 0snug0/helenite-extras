// One component's demo: a preview above the code that draws it. The code can be edited: Run imports it as a blob:
// module (app.md declares `code: true`, which allows that) and draws the preview again. Nothing runs on typing: demos
// open notices and modals, and a half-typed loop would hang the frame. Everything here is a @helenite/ui-kit part.
import * as kit from "@helenite/ui-kit";

// The one line `wrap` puts above the edited code, so an error's line is the editor's line plus this.
const HEAD_LINES = 1;
const wrap = (code) => `export default async (ui, el) => {\n${code}\n}`;

/** "TypeError: x is not a function (line 3)". The line is the editor's, when the stack names the edited module. */
export function describe(e, url) {
	const text = e?.message ? `${e.name}: ${e.message}` : String(e);
	const stack = String(e?.stack ?? "");
	const at = url ? stack.indexOf(`${url}:`) : -1;
	const line = at < 0 ? 0 : parseInt(stack.slice(at + url.length + 1), 10) - HEAD_LINES;
	return line > 0 ? `${text} (line ${line})` : text;
}

/**
 * What a demo threw later, from a click handler or a promise nobody awaited, shows in its preview too. `views()` gives the
 * previews on screen; the one it came from is known by the edited module's URL in the stack, so a thrown string (no
 * stack) only reaches the console. Returns the stop.
 */
export function catchLate(views) {
	const late = (e, from) => {
		for (const view of views()) if (view?.url && from.includes(view.url)) view.fail(e);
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
	return () => {
		window.removeEventListener("error", onError);
		window.removeEventListener("unhandledrejection", onRejection);
		if (console.error === logAndShow) console.error = log;
	};
}

/**
 * Draws section `s` into `host`. `edit` ({ draft, ran }) is what is in the editor and what was last run; it outlives the
 * demo, so an edit is kept while the app is open. `views` is the set of previews on screen, for `catchLate`. The code
 * starts folded unless `open` (or the demo has been edited), so a page of demos reads as a page of components.
 */
export function drawDemo(host, s, edit, views, { open = false } = {}) {
	let latest = 0;
	let shown = null;
	let cleanup = null;
	const stop = () => {
		const run = cleanup;
		cleanup = null;
		try {
			run?.();
		} catch (e) {
			console.warn(e);
		}
	};
	const card = kit.card(host, { title: s.title });
	const stage = card.body.createDiv({ cls: "ds-stage" });

	const panel = kit.disclosure(card.body, { title: "Code", open: open || edit.draft !== s.code || edit.ran !== null, compact: true });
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
		runEdited(edit.ran);
	};
	kit.button(actions, { text: "Run", icon: "play", variant: "primary", onClick: run });
	const reset = kit.button(actions, {
		text: "Reset",
		icon: "rotate-ccw",
		onClick: () => {
			edit.draft = box.value = s.code;
			edit.ran = null;
			runOriginal();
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

	/** A fresh, empty preview in the stage: a muted card; a `row` demo (buttons, badges) draws into a toolbar in it, so it wraps with gaps. */
	function preview() {
		stop();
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
				shownError.el.classList.add("ds-run-error");
				c.body.prepend(shownError.el);
			},
		};
		if (shown) views.delete(shown);
		views.add((shown = view));
		return view;
	}
	const keep = (out) => {
		if (typeof out === "function") cleanup = out;
	};

	function runOriginal() {
		latest++;
		const view = preview();
		try {
			keep(s.run(kit, view.el));
		} catch (e) {
			view.fail(e);
		}
	}

	// The old preview stays until the module is imported, so the page does not jump under the editor.
	async function runEdited(code) {
		const turn = ++latest;
		const url = URL.createObjectURL(new Blob([wrap(code)], { type: "text/javascript" }));
		let mod = null;
		let broken = null;
		try {
			mod = await import(/* @vite-ignore */ url);
		} catch (e) {
			broken = { e };
		} finally {
			URL.revokeObjectURL(url);
		}
		if (turn !== latest) return;
		const view = preview();
		view.url = url;
		if (broken) return view.fail(broken.e);
		try {
			keep(await mod.default(kit, view.el));
		} catch (e) {
			view.fail(e);
		}
	}

	sync();
	if (edit.ran === null) runOriginal();
	else runEdited(edit.ran);

	return () => {
		latest++;
		stop();
		if (shown) views.delete(shown);
		card.el?.remove?.();
	};
}
