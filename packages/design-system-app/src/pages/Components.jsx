// Components page: every part on one page that scrolls, each live above the code that draws it, beside a table of
// contents (Contents.jsx) that follows the part in view. The part the reader is at is the route's `section`: picking
// one in the contents adds a step, so Back and Forward walk them, and scrolling past one only replaces the step.
// An embed shows the one part its fence names.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { catchLate, drawDemo } from "../demo.js";
import { useApi, useFormat } from "../helenite/index.jsx";
import { Kit, useLatest } from "../Kit.jsx";
import { SECTIONS } from "../sections.generated.js";
import { inView, scrollToSection, sectionAt } from "../spy.js";
import { Contents } from "./Contents.jsx";

export { matching } from "./Contents.jsx";

const FORMATS = { narrow: 0, wide: 720 };
export const indexOf = (id) => SECTIONS.findIndex((s) => s.id === id);

export function Components({ section, pick }) {
	const api = useApi();
	const embed = api.view?.placement === "embed";
	const [ref, format] = useFormat(FORMATS);
	const s = SECTIONS[Math.max(0, indexOf(section))];
	// An unknown or missing section names the first in the route, without adding a step to the history.
	useEffect(() => {
		if (section !== s.id) pick(s.id, true);
	}, [section, s.id]); // eslint-disable-line react-hooks/exhaustive-deps

	// Section id -> { draft, ran }: what is in the editor and what was last run, kept while the app is open.
	const edits = useRef(new Map()).current;
	const editOf = (x) => {
		if (!edits.has(x.id)) edits.set(x.id, { draft: x.code, ran: null });
		return edits.get(x.id);
	};
	// The previews on screen; what their code throws later is shown in the one it came from.
	const views = useRef(new Set()).current;
	useEffect(() => catchLate(() => views), [views]);

	const scroller = useRef(null);
	const [active, setActive] = useState(s.id);
	// Counts the jumps to a part, so the contents brings its entry into view again even when it was already active.
	const [jumps, setJumps] = useState(0);
	// The section scrolling last reported, and one just scrolled to, which stays active while it shows (a short one at
	// the bottom never reaches the top) until the reader scrolls themselves.
	const spied = useRef(null);
	const pinned = useRef(null);
	const latest = useLatest({ pick, section: s.id });

	// A page hidden behind another tab has no layout: going to a part then waits until it shows again.
	const shown = () => Boolean(scroller.current?.clientHeight);
	const waiting = useRef(false);
	const find = (id) => scroller.current?.querySelector(`:scope > [data-section="${id}"]`);
	const reveal = (id) => {
		setActive(id);
		if (!shown()) return void (waiting.current = true);
		waiting.current = false;
		const el = find(id);
		if (el) scrollToSection(scroller.current, el);
		spied.current = pinned.current = id;
		setJumps((n) => n + 1);
	};
	// The route moved without the reader scrolling there (the contents, Back and Forward, a deep link): go to it.
	useLayoutEffect(() => {
		if (!embed && s.id !== spied.current) reveal(s.id);
	}, [s.id]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		const el = scroller.current;
		if (!el) return;
		let queued = false;
		const look = () => {
			queued = false;
			if (!shown()) return;
			const sections = [...el.querySelectorAll(":scope > .ds-section")];
			let id = sectionAt(el, sections);
			if (pinned.current) {
				const kept = find(pinned.current);
				if (kept && inView(el, kept)) id = pinned.current;
				else pinned.current = null;
			}
			if (!id || id === spied.current) return;
			spied.current = id;
			setActive(id);
			latest.current.pick(id, true);
		};
		const onScroll = () => {
			if (queued) return;
			queued = true;
			requestAnimationFrame(look);
		};
		const unpin = () => {
			pinned.current = null;
		};
		const reader = ["wheel", "touchmove", "keydown", "pointerdown"];
		const sizes = window.ResizeObserver
			? new ResizeObserver(() => {
					if (waiting.current && shown()) reveal(latest.current.section);
				})
			: null;
		sizes?.observe(el);
		el.addEventListener("scroll", onScroll, { passive: true });
		for (const type of reader) el.addEventListener(type, unpin, { passive: true });
		return () => {
			sizes?.disconnect();
			el.removeEventListener("scroll", onScroll);
			for (const type of reader) el.removeEventListener(type, unpin);
		};
	}, [embed]); // eslint-disable-line react-hooks/exhaustive-deps

	if (embed) {
		return (
			<div ref={ref} class="ds-components is-embed">
				<Kit class="ds-demo" deps={[s.id]} draw={(el) => drawDemo(el, s, editOf(s), views, { open: true })} />
			</div>
		);
	}
	return (
		<div ref={ref} class={`ds-components is-${format}`}>
			<Contents
				wide={format === "wide"}
				active={active}
				jumps={jumps}
				store={api.store}
				select={(id) => (id === latest.current.section ? reveal(id) : latest.current.pick(id))}
			/>
			<div class="ds-scroll" ref={scroller}>
				{SECTIONS.map((x) => (
					<section key={x.id} class="ds-section" data-section={x.id} aria-label={x.title}>
						<Kit class="ds-demo" deps={[x.id]} draw={(el) => drawDemo(el, x, editOf(x), views)} />
					</section>
				))}
			</div>
		</div>
	);
}
