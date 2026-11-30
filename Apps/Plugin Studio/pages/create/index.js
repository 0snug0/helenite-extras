// Create: a form for a new plugin, vault app or theme. A sandboxed frame cannot run create-helenite, so the page hands a
// brief to the user's agent session (api.agent.ask) and shows the same command to run by hand. Nothing here writes to the
// vault. Params: kind=plugin|app|theme (a link may pick the kind, never fill the form: the form's text reaches an agent).
import * as kit from "../../ui-kit.js";
import { APP_TEMPLATES, KINDS, REPOS, brief, command, openSteps, project, rebuildCommand, slug } from "../../create.js";
import { h, snippet } from "../../render.js";

const NOUN = { plugin: "plugin", app: "app", theme: "theme" };

export default async function mount(host, ctx) {
	const { api } = ctx;
	kit.setBridge(api);
	let saved = "";
	try { saved = (await ctx.store.get("repo")) ?? ""; } catch { saved = ""; }
	if (!REPOS.some((r) => r.value === saved)) saved = "";
	const form = { kind: "plugin", name: "", id: "", description: "", template: "app", repo: saved };
	let tried = false;
	// Both outlive a redraw: a brief on its way, and whether the user opened the brief.
	let sending = false;
	let briefOpen = false;
	let sendButton = null;

	const doc = host.ownerDocument;
	const bar = kit.toolbar(host, { label: "Create" });
	const kind = kit.segmented(bar, { label: "Make a:", value: form.kind, options: KINDS, onChange: (v) => ctx.go(ctx.id, { kind: v }) });
	const page = doc.createElement("div");
	page.className = "hel-page";
	host.appendChild(page);

	const about = kit.card(page, { title: "The project" });
	const nameField = kit.field(about.body, { label: "Name", fill: true });
	const name = kit.textInput(nameField.control, { placeholder: "Reading list", onInput: (v) => set("name", v) });
	const idField = kit.field(about.body, { label: "Id", hint: "Lowercase letters, digits and hyphens. Left empty, it comes from the name.", fill: true });
	const id = kit.textInput(idField.control, { onInput: (v) => set("id", v) });
	const descField = kit.field(about.body, { label: "Description", hint: "What it should do. It goes into the project, and the agent builds from it.", fill: true });
	kit.textInput(descField.control, { multiline: true, rows: 4, onInput: (v) => set("description", v) });
	const templateField = kit.field(about.body, { label: "Screens", fill: true });
	kit.dropdown(templateField.control, { value: form.template, options: APP_TEMPLATES, onChange: (v) => set("template", v) });
	const repoField = kit.field(about.body, { label: "helenite-extras is", hint: "The folder you opened as a vault, or extras/ inside the Helenite app's repository.", fill: true });
	kit.dropdown(repoField.control, { value: form.repo, options: REPOS, onChange: (v) => { set("repo", v); Promise.resolve(ctx.store.set("repo", v)).catch(() => {}); } });

	function set(key, value) {
		form[key] = value;
		draw();
	}

	/** The project, or null after showing what is wrong. */
	function checked() {
		tried = true;
		const p = draw();
		if (p.ok) return p;
		kit.notice(p.errors.name ?? p.errors.id, { kind: "error" });
		return null;
	}

	async function send() {
		const p = sending ? null : checked();
		if (!p) return;
		sending = true;
		sendButton.setBusy(true);
		try {
			// false: this Helenite has no agent to hand it to.
			if ((await api.agent.ask(brief(p))) === false) throw new Error("no agent is available");
			kit.notice("Sent to your agent session", { kind: "success" });
		} catch (err) {
			kit.notice(`The agent could not be reached: ${err?.message ?? err}. Run the command yourself instead.`, { kind: "error" });
		} finally {
			sending = false;
			sendButton.setBusy(false);
		}
	}

	async function open(p) {
		try {
			await api.workspace.openApp(p.id);
		} catch {
			kit.notice(`Helenite does not list ${p.name} yet. Make it first, then run “Apps: Rescan apps”.`, { kind: "error" });
		}
	}

	function draw() {
		const p = project(form);
		// An empty form is not wrong until the user asks for something from it.
		nameField.setError(p.errors.name && (tried || form.name) ? p.errors.name : null);
		idField.setError(p.errors.id && (tried || form.id || form.name) ? p.errors.id : null);
		idField.el.hidden = p.kind === "theme";
		templateField.el.hidden = p.kind !== "app";
		id.placeholder = slug(form.name) || "reading-list";
		// Everything under the form is redrawn as it is typed into. The cards sit on the page itself, so it spaces them.
		while (page.lastChild !== about.el) page.lastChild.remove();

		const agent = kit.card(page, { title: "With your agent" });
		h(agent.body, "p", `Your newest agent session gets a brief and makes the ${NOUN[p.kind]} (one starts if none is running). It scaffolds with create-helenite, then builds what the description asks for.`);
		sendButton = kit.button(kit.toolbar(agent.body, { label: "With your agent" }), { text: "Send to agent", icon: "bot", variant: "primary", onClick: send });
		sendButton.setBusy(sending);
		if (!p.ok) {
			kit.emptyState(page, "Enter a name to see the brief, the command and how to open the result.");
			return p;
		}
		const shown = kit.disclosure(page, { title: "The brief it gets", compact: true, open: briefOpen, onToggle: (open) => { briefOpen = open; shown.setOpen(open); } });
		snippet(shown.body, brief(p), { label: "Brief" });

		const terminal = kit.card(page, { title: "In a terminal" });
		h(terminal.body, "p", `Run this in the vault's folder (it needs Node 22 or later${p.kind === "theme" ? "" : ", npm and pnpm"}). It writes ${p.installed ? `${p.folder} and ${p.installed}` : p.folder}, and stops if that folder is already in use.`);
		snippet(terminal.body, command(p), { label: "Command" });

		const next = kit.card(page, { title: p.kind === "app" ? "Open it" : "Load it" });
		const list = h(next.body, "ol");
		for (const step of openSteps(p)) h(list, "li", step);
		if (p.kind === "app") kit.button(next.footer, { text: `Open ${p.name}`, icon: "app-window", onClick: () => open(p) });
		if (p.kind === "plugin") {
			h(next.body, "p", "After you change it, build and copy again; Helenite reloads an enabled plugin by itself.");
			snippet(next.body, rebuildCommand(p), { label: "Rebuild command" });
		}
		return p;
	}

	function apply(params = {}) {
		form.kind = KINDS.some((k) => k.value === params.kind) ? params.kind : "plugin";
		kind.setValue(form.kind);
		draw();
	}

	const off = ctx.onParams((params) => apply(params ?? {}));
	apply(ctx.params ?? {});
	return () => {
		off?.();
		bar.remove();
		page.remove();
	};
}
