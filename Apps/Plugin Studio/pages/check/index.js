// Check: where a plugin, app, theme or folder of code drifts from the design system, and what to use instead. The rules
// are check/ (scripts/design-check.mjs runs the same ones). Params: project=<slug> (it only picks a listed project).
import * as kit from "../../ui-kit.js";
import { check, kindOf, sources } from "../../check/index.js";
import { ROOTS, inside, listGlob, projects } from "../../check/projects.js";
import { DS_SECTIONS } from "../../docs.js";
import { quote } from "../../create.js";
import { h, openDesignSystem, snippet } from "../../render.js";

const KIND = { plugin: "plugin", app: "vault app", theme: "theme", code: "code" };
const SOURCE = /\.(css|js|mjs|ts|tsx|jsx)$/;
/** Files read at once: a project can hold hundreds. */
const BATCH = 16;

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function mount(host, ctx) {
	const { api } = ctx;
	kit.setBridge(api);
	const doc = host.ownerDocument;
	const bar = kit.toolbar(host, { label: "Check" });
	const again = kit.button(bar, { text: "Check again", icon: "refresh-cw", onClick: () => run() });
	const page = doc.createElement("div");
	page.className = "hel-page";
	host.appendChild(page);

	let list = [];
	let pick = null;
	// What a view without a project param shows, fixed at the first run so Back returns to it.
	let first = null;
	let wanted = ctx.params?.project;
	// A later run (another project, Check again) makes an earlier one's answer out of date.
	let latest = 0;

	function choose(slug) {
		Promise.resolve(ctx.store.set("project", slug)).catch(() => {});
		ctx.go(ctx.id, { project: slug });
	}

	function drawPicker(selected) {
		pick?.el.remove();
		pick = null;
		if (!list.length) return;
		pick = kit.dropdown(bar, {
			label: "Project",
			value: selected.slug,
			options: list.map((p) => ({ value: p.slug, text: `${p.name} (${KIND[p.kind]}) · ${p.folder}` })),
			onChange: choose,
		});
		bar.insertBefore(pick.el, again.el);
	}

	async function find() {
		const found = await Promise.all(ROOTS.map((root) => api.vault.list(`${root}/**`)));
		return projects(found.flat());
	}

	/** The project's files, as the script reads them. A file that cannot be read is named, not fatal. */
	async function read(project) {
		const paths = inside(await api.vault.list(listGlob(project.folder)), project.folder);
		const names = sources(paths).filter((p) => SOURCE.test(p));
		const files = [];
		const unread = [];
		for (let i = 0; i < names.length; i += BATCH) {
			await Promise.all(names.slice(i, i + BATCH).map(async (path) => {
				try {
					files.push({ path, text: await api.vault.read(`${project.folder}/${path}`) });
				} catch {
					unread.push(path);
				}
			}));
		}
		return { kind: kindOf(paths), files, unread };
	}

	async function run() {
		const mine = ++latest;
		page.replaceChildren();
		kit.loadingState(page, "Checking…");
		try {
			const found = await find();
			if (mine !== latest) return;
			list = found;
			const by = (slug) => list.find((p) => p.slug === slug);
			if (!first || !by(first)) {
				const saved = await Promise.resolve(ctx.store.get("project")).catch(() => null);
				first = (by(wanted) ?? by(saved) ?? list[0])?.slug ?? null;
			}
			const project = by(wanted) ?? by(first);
			drawPicker(project);
			if (!project) return drawNone();
			const { kind, files, unread } = await read(project);
			if (mine !== latest) return;
			draw({ ...project, kind }, check({ kind, files }), unread);
		} catch (err) {
			if (mine !== latest) return;
			page.replaceChildren();
			kit.errorState(page, `The project could not be checked: ${err?.message ?? err}`, run, { retryLabel: "Retry" });
		}
	}

	function drawNone() {
		page.replaceChildren();
		kit.emptyState(page, "No project to check yet. Create looks after new ones: plugins in Projects/, apps in Apps/.");
		kit.button(kit.toolbar(page, { label: "No projects" }), { text: "Create a project", icon: "plus", variant: "primary", onClick: () => ctx.go("create") });
		terminal(null);
	}

	function designButton(el, ds) {
		if (!ds) return;
		const title = ds.page === "tokens" ? "Tokens" : DS_SECTIONS[ds.section];
		const params = ds.page === "tokens" ? { page: "tokens" } : { page: "components", section: ds.section };
		kit.button(el, { icon: ds.page === "tokens" ? "palette" : "component", label: `${title} in the Design System`, variant: "icon", onClick: () => openDesignSystem(api, params) });
	}

	function draw(project, { findings, ignored, checked, failed }, unread) {
		page.replaceChildren();
		const files = [...new Set(findings.map((f) => f.file))];
		const summary = [
			findings.length ? `${count(findings.length, "finding")} in ${count(files.length, "file")}` : "No findings",
			`${count(checked.length, "file")} checked`,
			`${ignored.length} ignored`,
		].join(" · ");
		kit.statusText(page, summary, findings.length ? "warning" : "success");
		if (unread.length) kit.callout(page, { text: `Could not read ${unread.sort().join(", ")}.`, tone: "warning" });
		if (failed.length) kit.callout(page, { text: `Could not check ${failed.map((f) => f.file).join(", ")}.`, tone: "warning" });
		if (!findings.length) {
			kit.emptyState(page, checked.length ? `Nothing in ${project.folder} drifts from the design system.` : `${project.folder} has no sources to check.`);
		}
		for (const file of files) {
			const card = kit.card(page, { title: file });
			kit.table(card.body, {
				minWidth: "480px",
				columns: [
					{ key: "line", title: "Line", fit: true, align: "end", cell: (f) => String(f.line) },
					{ key: "finding", title: "Finding", cell: (f) => f.message },
					{ key: "use", title: "Use instead", cell: (f) => f.use.text },
				],
				rows: findings.filter((f) => f.file === file),
				actions: (f, cell) => designButton(cell, f.use.ds),
			});
		}
		if (ignored.length) {
			const box = kit.disclosure(page, { title: `Ignored findings (${ignored.length})`, compact: true });
			kit.table(box.body, {
				minWidth: "480px",
				columns: [
					{ key: "at", title: "Where", cell: (f) => `${f.file}:${f.line}` },
					{ key: "finding", title: "Finding", cell: (f) => f.message },
					{ key: "reason", title: "Reason", cell: (f) => f.reason },
				],
				rows: ignored,
			});
		}
		terminal(project);
	}

	/** The same check from a terminal, and the way to check what no app can read. */
	function terminal(project) {
		const repo = list.some((p) => p.folder.startsWith("extras/")) ? "extras/" : "";
		const script = `node ${repo}scripts/design-check.mjs`;
		const card = kit.card(page, { title: "From a terminal" });
		if (project) {
			h(card.body, "p", "The same check, run from the vault's folder. To keep a finding, write hel-ignore <rule>: reason in a comment on its line or the line above.");
			snippet(card.body, `${script} ${quote(project.folder)}`, { label: "Command" });
		}
		kit.callout(card.body, { text: "Installed themes are not listed: no app may read .helenite/. Check one with this command, with its folder's name.", tone: "info" });
		snippet(card.body, `${script} ${quote(".helenite/themes/<Name>")}`, { label: "Theme command" });
	}

	const off = ctx.onParams((params) => {
		const slug = params?.project;
		if (slug === wanted) return;
		wanted = slug;
		run();
	});
	run();
	return () => {
		latest++;
		off?.();
		bar.remove();
		page.remove();
	};
}
