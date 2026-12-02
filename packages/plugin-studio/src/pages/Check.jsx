// Check: where a plugin, app, theme or folder of code drifts from the design system, and what to use instead. Route:
// project=<slug> (a screen: Back returns to the project checked before). The slug only ever picks a listed project.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { button, dropdown, emptyState, errorState, loadingState, toolbar } from "@helenite/ui-kit";
import { Kit, useStored } from "../kit.jsx";
import { checkProject, findProjects } from "./check/run.js";
import { drawReport, drawTerminal } from "./check/report.js";

const KIND = { plugin: "plugin", app: "vault app", theme: "theme", code: "code" };

export default function Check({ api, params, go, open, store }) {
	const [saved, save, loaded] = useStored(store, "project", null);
	const [tick, setTick] = useState(0);
	const [state, setState] = useState({ status: "loading", list: [], report: null, error: null });
	// What a view without a project param shows, fixed at the first run so Back returns to it.
	const first = useRef(null);

	useLayoutEffect(() => {
		if (!loaded) return undefined;
		let on = true;
		setState((s) => ({ ...s, status: "loading", error: null }));
		(async () => {
			const list = await findProjects(api);
			const by = (slug) => list.find((p) => p.slug === slug);
			if (!first.current || !by(first.current)) first.current = (by(saved) ?? list[0])?.slug ?? null;
			const project = by(params.project) ?? by(first.current);
			if (!project) return on && setState({ status: "none", list, report: null, error: null });
			const report = await checkProject(api, project);
			if (on) setState({ status: "ready", list, report, error: null });
		})().catch((err) => on && setState((s) => ({ ...s, status: "error", error: err?.message ?? String(err) })));
		return () => { on = false; };
	}, [api, loaded, params.project, tick]); // eslint-disable-line react-hooks/exhaustive-deps

	const choose = (slug) => { save(slug); go({ project: slug }); };
	const selected = state.report?.project.slug ?? null;
	// Paths say where helenite-extras is: the vault itself, or extras/ in the app's repository.
	const repo = state.list.some((p) => p.folder.startsWith("extras/")) ? "extras/" : "";

	const bar = (el) => {
		const t = toolbar(el, { label: "Check" });
		if (state.list.length) {
			dropdown(t, {
				label: "Project",
				value: selected ?? state.list[0].slug,
				options: state.list.map((p) => ({ value: p.slug, text: `${p.name} (${KIND[p.kind]}) · ${p.folder}` })),
				onChange: choose,
			});
		}
		button(t, { text: "Check again", icon: "refresh-cw", onClick: () => setTick((n) => n + 1) });
	};

	const body = (el) => {
		const page = el.ownerDocument.createElement("div");
		page.className = "hel-page";
		el.appendChild(page);
		if (state.status === "loading") loadingState(page, "Checking…");
		else if (state.status === "error") errorState(page, `The project could not be checked: ${state.error}`, () => setTick((n) => n + 1), { retryLabel: "Retry" });
		else if (state.status === "none") {
			emptyState(page, "No project to check yet. Create looks after new ones: plugins in Projects/, apps in Apps/.");
			button(toolbar(page, { label: "No projects" }), { text: "Create a project", icon: "plus", variant: "primary", onClick: () => open("create") });
			drawTerminal(page, null, repo);
		} else drawReport(page, state.report, { api, repo });
	};

	return (
		<>
			<Kit draw={bar} deps={[state.list, selected]} />
			<Kit draw={body} deps={[state]} />
		</>
	);
}
