// Plugin Studio: guides and examples for building plugins, vault apps and themes with the design system, linked to the
// Design System app. shell.js (copied from Helenite's Media app by create-helenite, do not edit) draws the nav and one pane
// per page; router.js decides which page is current. Every page draws with ui-kit parts only.
// The guides and examples come from docs.js, generated from docs/dev by scripts/plugin-studio-docs.mjs: do not edit it.
import { mountShell } from "./shell.js";
import { button, chip, errorState, tabs, toolbar } from "./ui-kit.js";

// "guides" is where an unknown page id lands. Create and Check are filled by later parts (HELENITE-233, HELENITE-234).
const NAV = [["guides", "Guides"], ["examples", "Examples"], ["create", "Create"], ["check", "Check"]];
const page = name => () => import(/* @vite-ignore */ `./pages/${name}/index.js`);
const PAGES = { guides: page("guides"), examples: page("examples"), create: page("create"), check: page("check") };

export default function mount(root, api) {
	return mountShell(root, api, { nav: NAV, pages: PAGES, prefix: "app", parts: { button, chip, errorState, tabs, toolbar } });
}
