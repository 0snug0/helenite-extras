// A site built in Helenite and exported for the web: the request, the two pages the agent writes, the site as a tab
// (home, then schedule), the web build, and the same page in a browser frame. Only the tab turns teal: an exported site
// keeps its own look, which a Helenite theme does not restyle. `accentOn` keeps the step's `accent` to the tab.
import { typeIn } from "../frame.js";

const CODE = '<Hero title="Saturday Seed Swap"\n  action="Schedule" href="/schedule" />';
const HOME = { title: "Saturday Seed Swap", text: "Bring seeds, take seeds.", button: "Schedule" };
const SCHEDULE = { title: "Schedule", text: "10:00 Swap tables. 11:30 Sowing talk.", button: "Home" };

export default {
	name: "webapp",
	label: "Building a site in Helenite and exporting it for the web",
	accentOn: "site",
	rail: { title: "Apps", items: [], active: null },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Make a small site for the Saturday Seed Swap" }, { caption: "Say what site you want", ms: 180, rest: 800 }),
		{
			ms: 2600,
			caption: "The agent writes two pages",
			add: [
				{ id: "code", kind: "code", title: "content/index.mdx", text: CODE },
				{ id: "pages", kind: "system", icon: "circle-check", text: "Wrote index.mdx and schedule.mdx" },
			],
		},
		{
			ms: 2200,
			caption: "The site opens as a tab",
			rail: { items: ["Seed Swap"], active: "Seed Swap" },
			remove: ["ask", "code", "pages"],
			add: [{ id: "site", kind: "site", tab: "Tab: Seed Swap", page: HOME }],
		},
		{ ms: 2200, caption: "With a schedule page", set: { site: { page: SCHEDULE } } },
		{ ms: 700, set: { site: { page: HOME } } },
		{ ms: 1800, caption: "One command builds it for the web", add: [{ id: "built", kind: "system", icon: "circle-check", text: "npm run build:web finished" }] },
		{ ms: 2200, caption: "The same page, in a browser", add: [{ id: "browser", kind: "browser", url: "seed-swap.example", page: HOME }] },
		{ ms: 4200, caption: "Build it here, put it on the web", accent: "teal" },
	],
};
