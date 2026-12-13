// Publish: check a project, see where its listing stands on the Community Hub and submit it. Route:
// project=<slug> (a screen, as on Check), plus edit=1 for a listed entry's form.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { buildEntry, hubEntryUrl, LEVELS, ruleName, scanProject } from "@helenite/registry";
import { button, callout, card, dropdown, emptyState, errorState, listRow, loadingState, openUrl, toolbar } from "@helenite/ui-kit";
import { Kit, useStored } from "../kit.jsx";
import { findProjects } from "./check/run.js";
import { fieldsOf } from "./publish/brief.js";
import { drawListing, drawSend, factsOf } from "./publish/listing.js";
import { readFolder } from "./publish/run.js";
import { isListed, loadHub, statusLine, statusOf } from "./publish/status.js";

const KIND = { plugin: "plugin", app: "vault app", theme: "theme", code: "code" };

/** The project's entry, the Hub's listing of it, and what the checks say. */
function assess({ selected, project }, hub) {
	const folder = selected.folder.split("/").at(-1);
	const built = (values) => buildEntry({ project, folder, values, inRepo: project.inRepo });
	const entry = built({ author: project.manifest.author });
	const listed = hub?.entries?.find((e) => e.id === entry.id) ?? null;
	const result = scanProject({ project, entry, communityIds: listed ? new Set() : hub?.ids ?? new Set() });
	return { entry, listed, result };
}

function drawChecks(page, findings) {
	if (!findings.length) return;
	const body = card(page, { title: "Checks" }).body;
	// The failures first.
	for (const f of [...findings].sort((a, b) => (a.level === b.level ? 0 : a.level === "fail" ? -1 : 1))) {
		const text = f.file && !f.message.includes(f.file) ? `${f.message} (${f.file})` : f.message;
		listRow(body, { title: ruleName(f.rule), sub: text, status: LEVELS[f.level] }).title = text;
	}
}

export default function Publish({ api, params, go, open, store }) {
	const [saved, save, loaded] = useStored(store, "project", null);
	const [tick, setTick] = useState(0);
	const [state, setState] = useState({ status: "loading", list: [] });
	const [hub, setHub] = useState(null);
	// What a view without a project param shows, fixed at the first run so Back returns to it.
	const first = useRef(null);
	const send = useRef({ sent: null, sending: false });
	const edit = params.edit === "1";

	useLayoutEffect(() => {
		let on = true;
		setHub(null);
		loadHub(api).then((next) => on && setHub(next));
		return () => { on = false; };
	}, [api, tick]);

	useLayoutEffect(() => {
		if (!loaded) return undefined;
		let on = true;
		setState((s) => ({ status: "loading", list: s.list }));
		(async () => {
			const list = await findProjects(api);
			const by = (slug) => list.find((p) => p.slug === slug);
			if (!first.current || !by(first.current)) first.current = (by(saved) ?? list.find((p) => p.kind !== "code") ?? list[0])?.slug ?? null;
			const selected = by(params.project) ?? by(first.current);
			if (!selected) return on && setState({ status: "none", list });
			const project = selected.kind === "code" ? null : await readFolder(api, selected);
			const read = async (key) => (await store?.get(key)) ?? {};
			const values = { new: await read(`listing:${selected.slug}`), edit: await read(`listing:${selected.slug}:edit`) };
			if (on) setState({ status: "ready", list, selected, project, values });
		})().catch((err) => on && setState((s) => ({ status: "error", list: s.list, error: err?.message ?? String(err) })));
		return () => { on = false; };
	}, [api, loaded, params.project, tick]); // eslint-disable-line react-hooks/exhaustive-deps

	const ready = state.status === "ready" && state.project;
	const seen = useMemo(() => (ready ? assess(state, hub) : null), [state, hub]); // eslint-disable-line react-hooks/exhaustive-deps
	const status = seen && statusOf(hub, seen.listed, state.project.manifest.version);
	const listedView = seen && isListed(status) && !edit;
	const editing = Boolean(seen && isListed(status) && edit);
	const slug = state.selected?.slug ?? null;

	const bar = (el) => {
		const t = toolbar(el, { label: "Publish" });
		if (state.list.length) {
			dropdown(t, {
				label: "Project",
				value: slug ?? state.list[0].slug,
				options: state.list.map((p) => ({ value: p.slug, text: `${p.name} (${KIND[p.kind]}) · ${p.folder}` })),
				onChange: (project) => { save(project); go({ project }); },
			});
		}
		button(t, { variant: "icon", icon: "refresh-cw", label: "Check again", onClick: () => setTick((n) => n + 1) }).el.classList.add("hel-toolbar-end");
	};

	const top = (page) => {
		if (state.status === "loading") return void loadingState(page, "Checking…");
		if (state.status === "error") return void errorState(page, `The project could not be checked: ${state.error}`, () => setTick((n) => n + 1), { retryLabel: "Retry" });
		if (state.status === "none") {
			emptyState(page, "No project to publish yet. Create looks after new ones: plugins in Projects/, apps in Apps/.");
			button(toolbar(page, { label: "No projects" }), { text: "Create a project", icon: "plus", variant: "primary", onClick: () => open("create") });
			return;
		}
		if (!state.project) return void callout(page, { tone: "info", text: "This folder has nothing to list: it needs an app.md or a manifest.json." });
		callout(page, { ...statusLine(status, { listed: seen.listed, version: state.project.manifest.version, findings: seen.result.findings }), live: true });
		if (!listedView) return void drawChecks(page, seen.result.findings);
		const actions = toolbar(page, { label: "Listing" });
		button(actions, { text: "View on the Hub", icon: "arrow-up-right", onClick: () => openUrl(hubEntryUrl(seen.listed.id)) }).el.classList.add("hel-toolbar-end");
		button(actions, { text: "Edit listing", icon: "pencil", onClick: () => go({ project: slug, edit: "1" }) });
	};

	// The form is drawn apart from the status, so the Hub answering does not redraw what is being typed.
	const showForm = Boolean(seen) && !listedView;
	const facts = showForm ? factsOf({ project: state.project, entry: seen.entry, result: seen.result, checkedIds: state.project.kind !== "plugin" || !hub || Boolean(hub.ids) || isListed(status) }) : null;
	const failed = showForm && seen.result.findings.some((f) => f.level === "fail");

	const form = (page) => {
		if (!showForm) return;
		const { project, selected, values } = state;
		const key = editing ? "edit" : "new";
		const before = editing ? fieldsOf(project, seen.listed) : null;
		const fields = { ...(before ?? fieldsOf(project, null)), ...values[key] };
		const inRepo = editing ? seen.listed.path !== undefined : Boolean(project.inRepo);
		const target = { folder: selected.folder, name: seen.entry.name, id: seen.entry.id, inRepo, before };
		let changed = () => {};
		const onChange = () => {
			values[key] = { ...fields };
			store?.set(`listing:${selected.slug}${editing ? ":edit" : ""}`, values[key]);
			changed();
		};
		const check = drawListing(page, { facts, fields, inRepo, onChange });
		changed = drawSend(page, { api, state: send.current, check, fields, target, disabled: failed });
	};

	return (
		<div class="hel-page is-readable">
			<Kit draw={bar} deps={[state.list, slug]} />
			<Kit draw={top} deps={[state, hub, edit]} />
			<Kit draw={form} deps={[showForm, editing, slug, JSON.stringify(facts), failed]} />
		</div>
	);
}
