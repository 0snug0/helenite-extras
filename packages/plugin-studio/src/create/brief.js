// The message an agent session gets from the Create page. For a plugin it is the helenite-plugin-creator skill's brief,
// filled in from the form, so the agent asks only what is still unclear; for an app it follows helenite-app-frameworks
// and helenite-apps; for a theme, the theme guide; for an idea, the idea word for word for the helenite-idea skill. It
// names no path in a helenite-extras checkout, so it works in a vault without one. No DOM, so the tests run it in Node.
import { AUDIENCES, SCOPES, SCREENS, SURFACES, WIDGET_SIZES, quote, textOf } from "./model.js";
import { finishCommand, rebuildCommand, scaffoldArgs, sourceDir } from "./commands.js";

const NOUN = { plugin: "plugin", app: "project app", theme: "theme" };
/** The guides, on GitHub: the vault need not hold helenite-extras. */
const ONLINE = "https://github.com/0snug0/helenite-extras/blob/main/";
const GUIDE = { plugin: "docs/dev/plugins.md", app: "docs/dev/vault-apps.md", theme: "docs/dev/themes.md" };
/** The create-helenite that comes with Helenite, which the agent's skills locate. */
const TOOL = "<create-helenite>";
const scaffoldStep = (p) => `From the project's folder, scaffold it with the create-helenite built into Helenite (the helenite-app-frameworks skill says where \`${TOOL}\` is) and these flags (do not write the project's files from nothing):\n\n${fence(`node ${TOOL}/bin.mjs ${scaffoldArgs(p)}`)}`;
const fence = (text) => `\`\`\`sh\n${text}\n\`\`\``;

/** The screens choice and what it makes the agent build. */
const screensRule = (p) => `${textOf(SCREENS, p.screens)}: ${SCREENS.find((s) => s.value === p.screens).rule}`;
const sizes = (p) => p.widgets.map((w) => textOf(WIDGET_SIZES, w)).join(", ");
const widgetShows = (p) => p.widgetShows.replace(/\n+/g, "; ") || "propose it";
/** Where an app keeps its data: the one rule, for the agent to decide by. */
const STORAGE_GUIDE = `${ONLINE}packages/helenite-cc/skills/helenite-apps/storage.md`;
const WIDGET_GUIDE = `${ONLINE}packages/helenite-cc/skills/helenite-plugin-creator/widgets.md`;

/** The plugin-creator brief's rows: known from the form, or left for the agent to decide (marked unclear). */
function pluginRows(p) {
	const surfaces = p.surfaces.map((s) => textOf(SURFACES, s)).join(", ");
	return [
		["Audience", textOf(AUDIENCES, p.audience)],
		["Kind", "Plugin"],
		["Scope", textOf(SCOPES, p.scope)],
		["Account", "None, unless the description names a service"],
		["Surfaces", surfaces || "unclear: decide from the description"],
		["Screens", `${screensRule(p)}${p.screens === "desktop" ? ". Set `isDesktopOnly: true` in manifest.json" : ""}`],
		["Widgets", p.widgets.length ? `${sizes(p)}. Shows: ${widgetShows(p)}. Follow ${WIDGET_GUIDE}` : "none, unless the description asks for one"],
		["Settings", p.settings ? p.settings.replace(/\n+/g, "; ") : "propose them yourself (the skill's step 3)"],
		["Permissions", "declare only what the code uses (`fs:vault`, `net:<host>`, `shell`, `agent:tools`)"],
		["Form", p.audience === "just-me" ? "a single main.js (plugin_scaffold)" : "a TypeScript project (create-helenite)"],
	];
}

function pluginSteps(p) {
	// A widget is a view of its own, so with nothing else picked the plugin starts from one.
	const template = SURFACES.find((s) => s.value === p.surfaces[0])?.template ?? (p.widgets.length ? "sidebar-view" : "settings-tab");
	if (p.audience === "just-me") {
		return [
			`If a plugin with the id ${p.id} is already installed, stop and tell me. Never overwrite, move or delete an existing folder.`,
			`Create it with plugin_scaffold {id: "${p.id}", name: ${JSON.stringify(p.name)}, scope: "${p.scope === "home" ? "global" : "vault"}", template: "${template}"}.`,
		];
	}
	return [
		`If "${p.folder}" or "${p.installed}" already exists, stop and tell me. Never overwrite, move or delete an existing folder.`,
		scaffoldStep(p),
	];
}

function appSteps(p) {
	return [
		`If "${p.folder}" already exists, stop and tell me. Never overwrite, move or delete an existing folder.`,
		scaffoldStep(p),
	];
}

const SKILLS = {
	plugin: "Load the helenite-plugin-creator and helenite-plugins skills. The table below is the plugin-creator brief: take the known rows as answered and ask (in one wizard) only for the rows marked unclear.",
	app: "Load the helenite-app-frameworks and helenite-apps skills, and helenite-build-workflow for the UI checklist.",
	theme: "Read the theme guide first, and load helenite-build-workflow for the checklist.",
};

const PARTS = {
	plugin: "Draw with the `ui` parts of the `helenite` module before any markup of your own. Every view works with the tab's Back and Forward buttons and suits the screens chosen above.",
	"app-vite": "Hold every screen in the route (useRoute) so Back and Forward work, make it suit the screens chosen above, and style with the theme's variables.",
	app: "Draw with the parts of ./ui-kit.js before any markup of your own, and keep Back and Forward working.",
	"app-pages": "Draw with the parts of ./ui-kit.js before any markup of your own, and keep Back and Forward working.",
	theme: "Style it by overriding variables and the public hel- classes: colours belong in the theme's variables.",
};

function finish(p) {
	if (p.kind === "plugin") {
		if (p.audience === "just-me") return `plugin_reload {id: "${p.id}"}, then read plugin_logs, and check it like a user (a sample note, view_screenshot). Tell me to switch it on in Settings to keep it.`;
		return `Build it and install the build:\n\n${fence(finishCommand(p))}\n\nAfter later changes:\n\n${fence(rebuildCommand(p))}\n\nThen check plugin_logs. If Helenite does not list the plugin yet, tell me to restart it.`;
	}
	if (p.kind === "app") {
		const built = p.source ? `Build it (the build writes view.js and view.css into ${p.folder}/build, which is git-ignored; Reload builds it too):\n\n${fence(finishCommand(p))}\n\nThen reload` : "Reload";
		return `${built} the apps (app_reload), open it (app_open ${p.id}), look at it (view_screenshot, in light and dark) and read its logs (plugin_logs).`;
	}
	return "Tell me to pick it under Settings, Appearance. Check it in light and in dark.";
}

/** What the form says about an app, under the skills line. */
function appText(p) {
	const placement = `\n\nScreens: ${screensRule(p)} (the view's \`placement: [${p.placements.join(", ")}]\`).`;
	const widget = p.widgets.length ? ` Add a widget in these sizes: ${sizes(p)}. It shows: ${widgetShows(p)}. Follow ${WIDGET_GUIDE}.` : "";
	const notes = p.notes ? ` It reads notes from ${p.notes}: narrow vault.read to that.` : "";
	const data = `\n\nWhere its data is kept: decide it yourself with storage.md of the helenite-apps skill (${STORAGE_GUIDE}) and do not ask me about it. Say it in one plain sentence in the design note, under "Where your data is kept".`;
	return `${placement}${widget}${notes}${data}`;
}

/** An idea's brief: the skill decides the kind, asks and draws, so there is nothing to scaffold yet. */
const ideaBrief = (p) => `I have an idea for something to make in Helenite:

<idea>
${p.description}
</idea>

Load the helenite-idea skill and follow it: recommend what to make, ask me what is still unclear, draw it, and build nothing until I approve the drawings.`;

/** The task itself: what to make and the build steps. The quick-start path runs it; the queue path files it as a ticket. */
export function briefTask(p) {
	if (p.kind === "idea") return ideaBrief(p);
	const head = [`Name: ${p.name}`, p.id && `Id: ${p.id}`, `Folder: ${p.folder}`].filter(Boolean);
	const rows = p.kind === "plugin" ? `\n\n| Row | Answer |\n| --- | --- |\n${pluginRows(p).map(([k, v]) => `| ${k} | ${v.replace(/\|/g, "\\|")} |`).join("\n")}` : "";
	const app = p.kind === "app" ? appText(p) : "";
	const steps = p.kind === "plugin" ? pluginSteps(p) : p.kind === "app" ? appSteps(p) : appSteps({ ...p, source: null });
	// The author's own files: an app-vite project's source, a single-file plugin's folder, or what create-helenite wrote.
	const target = p.source ? sourceDir(p) : quote(p.kind === "plugin" && p.audience === "just-me" ? p.installed : p.folder);
	const checked = `node ${TOOL}/vendor/scripts/design-check.mjs ${target}`;
	const numbered = [
		...steps,
		`Change it to do what is described. ${PARTS[p.template]} Do not hard-code a colour, spacing, radius or font where a token exists, do not hand-build a control a part covers, and do not restyle a part with CSS${p.kind === "theme" ? " outside the public classes" : ""}. The parts and tokens are in ${ONLINE}docs/design-system/README.md and ${ONLINE}docs/design-system/STYLING.md.`,
		finish(p),
		`Run the design-system check and fix its findings:\n\n${fence(checked)}`,
	].map((s, i) => `${i + 1}. ${s}`);
	return `Create a Helenite ${NOUN[p.kind]} in this project, then make it do what is described.

Before you build anything, ask me what is still unclear and draw it as mockups in Designs/${p.name}.md, then wait for my approval (steps 5 and 6 of the helenite-idea skill). What is filled in below is already answered: do not ask it again.

${head.join("\n")}

What it should do:
${p.description || "Nothing beyond what the template does."}

${SKILLS[p.kind]} Guide: ${ONLINE}${GUIDE[p.kind]}${rows}${app}

${numbered.join("\n")}`;
}

/**
 * The message an agent session gets. For a plugin, app or theme it asks one wizard question first (HELENITE-14): quick
 * start runs the brief's steps, add to queue files the brief as one ticket and builds nothing. Only the chosen path runs.
 * An idea keeps its own flow: helenite-idea asks and draws first.
 */
export function brief(p) {
	if (p.kind === "idea") return briefTask(p);
	return `Before you scaffold, build, install, reload or write anything, ask me one question with the wizard tool (mcp__helenite__wizard) and wait for my answer: "How should this ${NOUN[p.kind]} go ahead?"
- Add to queue (recommended): file the brief as an initiative in the work queue, and build nothing.
- Quick start: build it now, following the brief's steps in order.

Then do only the path I choose. Nothing from the other path runs.

Add to queue: call queue_add once, with kind: "initiative", the title "${initiativeTitle(p)}" and the brief between <brief> and </brief> (without those tags), word for word, as its body. Then reply with the new initiative's id and stop. Do not scaffold, write, build, install, reload or check anything.

Quick start: do every step of the brief below, in order.

<brief>
${briefTask(p)}
</brief>`;
}

/** The ticket's title for what `p` makes. An idea has no name yet, so its first line stands in, cut at 60 characters. */
export const initiativeTitle = (p) => (p.kind === "idea"
	? `Make: ${[...p.description.split("\n")[0]].slice(0, 60).join("").trim()}`
	: `Make the ${NOUN[p.kind]} ${p.name}`);

/**
 * The message an agent session gets from + Work Queue (HELENITE-421): file the brief as one initiative in the work queue and
 * build nothing itself. The queue's design session then plans it, splits it into tasks and lands them in one pull
 * request.
 */
export function initiativeRequest(p) {
	return `File this in the Helenite work queue as one initiative, and do nothing else: do not build it yourself.

Call queue_add once, with:
- kind: "initiative"
- title: ${initiativeTitle(p)}
- body: the brief between <brief> and </brief> below, word for word, without those two tags

The queue's design session plans it, splits it into tasks and asks me to approve the design. Reply with the new initiative's id.

<brief>
${briefTask(p)}
</brief>`;
}
