// Create: a form, in steps, for a new plugin, vault app or theme, or just an idea ("Not sure yet", where the agent picks
// the kind). A sandboxed frame cannot run create-helenite, so the last step hands a brief to the user's agent session
// (api.agent.ask) and, for a picked kind, shows the same work as a command to run by hand. Nothing here writes to the
// vault. Route: kind=idea|plugin|app|theme step=kind|about|details|make. Each step is a
// screen, so the tab's Back and Forward walk them (the page draws no Back of its own) and the step bar goes to any step; a link may pick the kind and step, never fill the form (its text reaches an
// agent), and a step whose earlier fields are wrong shows the step that has them.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { button, card, sectionHeading, tabs, toolbar } from "@helenite/ui-kit";
import { KINDS, STEP_TITLES, emptyForm, project, reachable, slug, stepsOf } from "../create/model.js";
import { Kit } from "../kit.jsx";
import { drawAbout, drawDetails, drawKind } from "./create/fields.js";
import { drawMake } from "./create/make.js";

const DRAW = { kind: drawKind, about: drawAbout, details: drawDetails };
// The step bar's labels: short, so the bar stays on one line in a narrow pane (the heading has the full title).
const STEP_TABS = { kind: "Kind", about: "Name", details: "Details", make: "Make" };
const stepTab = (kind, step) => (kind === "idea" && step === "about" ? "Idea" : STEP_TABS[step]);
const kindIn = (k) => (KINDS.some((o) => o.value === k) ? k : null);

export default function Create({ api, params, go }) {
	const [form, setForm] = useState(() => ({ ...emptyForm(), kind: kindIn(params.kind) ?? emptyForm().kind }));
	const set = (patch) => setForm((f) => ({ ...f, ...patch }));
	// A link (or Back) that names another kind switches the form to it.
	useLayoutEffect(() => { const k = kindIn(params.kind); if (k && k !== form.kind) set({ kind: k }); }, [params.kind]); // eslint-disable-line react-hooks/exhaustive-deps

	const p = project(form);
	const steps = stepsOf(p.kind);
	const requested = params.step ?? (params.kind ? "about" : "kind");
	const step = reachable(p, requested);
	const at = steps.indexOf(step);
	// An empty field is not wrong until the user asks to go on from it.
	const [tried, setTried] = useState(false);
	useLayoutEffect(() => {
		if (params.step && step !== params.step) { setTried(true); go({ kind: p.kind, step }, { replace: true }); }
	}, [params.step, step]); // eslint-disable-line react-hooks/exhaustive-deps

	const to = (s) => go({ kind: p.kind, step: s });
	const next = () => {
		if (step === "about" && !p.ok) return setTried(true);
		setTried(false);
		to(steps[at + 1]);
	};

	// Picking a kind keeps the route's kind in step, without a history entry of its own.
	const pick = (patch) => { set(patch); if (patch.kind) go({ kind: patch.kind, step: "kind" }, { replace: true }); };
	const startOver = () => { make.current.sent = null; setForm(emptyForm()); setTried(false); go({}); };
	// The parts are drawn once per step, so their buttons call through `live` to this render's form.
	const live = useRef(null);
	live.current = { next, to, startOver };

	// The step bar (each step a tab: a later step whose earlier fields are wrong shows the step that has them), then the
	// step's title and where it is in the form; the last step's button sits at its end. The idea step has no title: its
	// one field's label says it all.
	const header = (el) => {
		const bar = tabs(el, { tabs: steps.map((s, i) => ({ id: s, text: `${i + 1}. ${stepTab(p.kind, s)}` })), value: step, onSelect: (s) => live.current.to(s) });
		bar.el.setAttribute("aria-label", "Steps");
		if (p.kind === "idea" && step === "about") return;
		const head = sectionHeading(el, { title: STEP_TITLES[step], extra: `Step ${at + 1} of ${steps.length}` });
		if (step === "make") button(head.actions, { text: "Start over", icon: "rotate-ccw", onClick: () => live.current.startOver() });
	};

	// Fields are drawn once per step and kind; their errors follow the form without a redraw, so typing keeps focus.
	const fields = useRef({});
	const make = useRef({ sending: false, briefOpen: false, sent: null });
	const drawStep = (el) => {
		header(el);
		const c = card(el);
		fields.current = DRAW[step](c.body, form, { set: pick });
		const bar = toolbar(c.footer, { label: "Steps" });
		const on = button(bar, { text: step === steps[steps.length - 2] ? "Review" : "Next", variant: "primary", onClick: () => live.current.next() });
		on.el.classList.add("hel-toolbar-end");
		return fields.current.stop;
	};
	useLayoutEffect(() => {
		const f = fields.current;
		f.name?.setError(p.errors.name && (tried || form.name) ? p.errors.name : null);
		f.id?.setError(p.errors.id && (tried || form.id || form.name) ? p.errors.id : null);
		f.description?.setError(p.errors.description && tried ? p.errors.description : null);
		if (f.id?.input) f.id.input.placeholder = slug(form.name) || "reading-list";
	});

	const drawLast = (el) => { header(el); drawMake(el, p, { api, state: make.current }); };
	const key = useMemo(() => JSON.stringify(p), [form]); // eslint-disable-line react-hooks/exhaustive-deps

	return (
		<div class="hel-page is-readable">
			{step === "make"
				? <Kit draw={drawLast} deps={[key]} />
				: <Kit draw={drawStep} deps={[step, p.kind]} />}
		</div>
	);
}
