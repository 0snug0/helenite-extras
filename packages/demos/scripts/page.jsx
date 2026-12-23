// The page the recorder films, and a place to look at the demos while changing them. record.mjs bundles it into
// out/index.html with the design system's stylesheet. `?demo=agent` shows that demo alone, filling the window, plays it
// once and marks the page done (with
// a title card and an end card when the demo has a `title`, cards.jsx); with no demo named, it shows every one, each wide and narrow.
import { installTooltips, setBridge } from "@helenite/ui-kit";
import * as lucide from "lucide";
import { render } from "preact";
import { DEMOS } from "../src/demos/index.js";
import { DEMO_NAMES, Demo } from "../src/index.js";
import { Video } from "./cards.jsx";
import { VIDEOS } from "./team/index.js";
import { Stage } from "./team/Stage.jsx";
import "./page.css";

// The kit draws its own icons and asks the host for the rest: here Lucide's package answers.
const shapes = lucide.icons ?? lucide;
const pascal = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const shapeOf = (name) => {
	const node = shapes[pascal(name)];
	return Array.isArray(node) ? node.map(([tag, attrs]) => [tag, Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)]))]) : null;
};
setBridge({ ui: { icons: async (names) => Object.fromEntries(names.map((n) => [n, shapeOf(n)]).filter(([, s]) => s)) } });
installTooltips(document);

const only = new URLSearchParams(location.search).get("demo");
const stage = document.getElementById("stage");

function Gallery() {
	return DEMO_NAMES.map((name) => (
		<section class="demo-page-pair" key={name}>
			<div class="demo-page-wide"><Demo name={name} /></div>
			<div class="demo-page-narrow"><Demo name={name} /></div>
		</section>
	));
}

if (only && VIDEOS[only]) {
	// A video filmed at its real size: only the cards are doubled.
	document.body.classList.add("is-stage");
	const at = new URLSearchParams(location.search).get("step");
	render(at === null ? <Video demo={VIDEOS[only]} /> : <Stage demo={VIDEOS[only]} at={Number(at)} />, stage);
} else if (only && DEMOS[only]?.title) {
	document.body.classList.add("is-recording", "is-framed");
	render(<Video demo={DEMOS[only]} />, stage);
} else if (only) {
	document.body.classList.add("is-recording");
	render(<Demo name={only} loop={false} controls={false} onEnd={() => { document.body.dataset.done = "true"; }} />, stage);
} else render(<Gallery />, stage);
