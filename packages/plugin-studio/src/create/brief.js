// The message an agent session gets from the Create page. For a plugin it is the helenite-plugin-creator skill's brief,
// filled in from the form, so the agent asks only what is still unclear; for an app it follows helenite-app-frameworks
// and helenite-apps; for a theme, the theme guide. No DOM, so the tests run it in Node.
import { AUDIENCES, PLACEMENTS, SCOPES, SURFACES, quote, textOf } from "./model.js";
import { finishCommand, rebuildCommand, scaffoldCommand, sourceDir } from "./commands.js";

const NOUN = { plugin: "plugin", app: "vault app", theme: "theme" };
const GUIDE = { plugin: "docs/dev/plugins.md", app: "docs/dev/vault-apps.md", theme: "docs/dev/themes.md" };
const fence = (text) => `\`\`\`sh\n${text}\n\`\`\``;

/** The plugin-creator brief's rows: known from the form, or left for the agent to decide (marked unclear). */
function pluginRows(p) {
	const surfaces = p.surfaces.map((s) => textOf(SURFACES, s)).join(", ");
	return [
		["Audience", textOf(AUDIENCES, p.audience)],
		["Kind", "Plugin"],
		["Scope", textOf(SCOPES, p.scope)],
		["Account", "None, unless the description names a service"],
		["Surfaces", surfaces || "unclear: decide from the description"],
		["Settings", p.settings ? p.settings.replace(/\n+/g, "; ") : "propose them yourself (the skill's step 3)"],
		["Permissions", "declare only what the code uses (`fs:vault`, `net:<host>`, `shell`, `agent:tools`)"],
		["Form", p.audience === "just-me" ? "a single main.js (plugin_scaffold)" : "a TypeScript project (create-helenite)"],
	];
}

function pluginSteps(p) {
	const template = SURFACES.find((s) => s.value === p.surfaces[0])?.template ?? "settings-tab";
	if (p.audience === "just-me") {
		return [
			`If a plugin with the id ${p.id} is already installed, stop and tell me. Never overwrite, move or delete an existing folder.`,
			`Create it with plugin_scaffold {id: "${p.id}", name: ${JSON.stringify(p.name)}, scope: "${p.scope === "home" ? "global" : "vault"}", template: "${template}"}.`,
		];
	}
	return [
		`If "${p.folder}" or "${p.installed}" already exists, stop and tell me. Never overwrite, move or delete an existing folder.`,
		`From the vault's folder, scaffold it with create-helenite (do not write the project's files from nothing):\n\n${fence(scaffoldCommand(p))}`,
	];
}

function appSteps(p) {
	return [
		`If "${p.folder}" already exists, stop and tell me. Never overwrite, move or delete an existing folder.`,
		`From the vault's folder, scaffold it with create-helenite (do not write the project's files from nothing):\n\n${fence(scaffoldCommand(p))}`,
	];
}

const SKILLS = {
	plugin: "Load the helenite-plugin-creator and helenite-plugins skills. The table below is the plugin-creator brief: take the known rows as answered and ask (in one wizard) only for the rows marked unclear.",
	app: "Load the helenite-app-frameworks and helenite-apps skills, and helenite-build-workflow for the UI checklist.",
	theme: "Read the theme guide first, and load helenite-build-workflow for the checklist.",
};

const PARTS = {
	plugin: "Draw with the `ui` parts of the `helenite` module before any markup of your own. Every view works with the tab's Back and Forward buttons and follows the panel's width.",
	"app-vite": "Hold every screen in the route (useRoute) so Back and Forward work, keep the app responsive from wide down to about 300px, and style with the theme's variables.",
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

/** The task itself: what to make and the build steps. The quick-start path runs it; the queue path files it as a ticket. */
export function briefTask(p) {
	const head = [`Name: ${p.name}`, p.id && `Id: ${p.id}`, `Folder: ${p.folder}`].filter(Boolean);
	const rows = p.kind === "plugin" ? `\n\n| Row | Answer |\n| --- | --- |\n${pluginRows(p).map(([k, v]) => `| ${k} | ${v.replace(/\|/g, "\\|")} |`).join("\n")}` : "";
	const app = p.kind === "app" ? `\n\nIt shows in: ${p.placements.map((v) => textOf(PLACEMENTS, v).toLowerCase()).join(", ")} (the view's placement).${p.notes ? ` It reads notes from ${p.notes}: narrow vault.read to that.` : ""}` : "";
	const steps = p.kind === "plugin" ? pluginSteps(p) : p.kind === "app" ? appSteps(p) : appSteps({ ...p, source: null });
	// The author's own files: an app-vite project's source, a single-file plugin's folder, or what create-helenite wrote.
	const target = p.source ? sourceDir(p) : quote(p.kind === "plugin" && p.audience === "just-me" ? p.installed : p.folder);
	const checked = `node ${p.repo}scripts/design-check.mjs ${target}`;
	const numbered = [
		...steps,
		`Change it to do what is described. ${PARTS[p.template]} Do not hard-code a colour, spacing, radius or font where a token exists, do not hand-build a control a part covers, and do not restyle a part with CSS${p.kind === "theme" ? " outside the public classes" : ""}. The parts and tokens are in ${p.repo}docs/design-system/README.md and STYLING.md.`,
		finish(p),
		`Run the design-system check and fix its findings:\n\n${fence(checked)}`,
	].map((s, i) => `${i + 1}. ${s}`);
	return `Create a Helenite ${NOUN[p.kind]} in this vault, then make it do what is described.

${head.join("\n")}

What it should do:
${p.description || "Nothing beyond what the template does."}

${SKILLS[p.kind]} Guide: ${p.repo}${GUIDE[p.kind]}.${rows}${app}

${numbered.join("\n")}`;
}

/**
 * The message an agent session gets. It asks one wizard question first (HELENITE-14): quick start runs the brief's steps,
 * add to queue files the brief as one ticket and builds nothing. Only the chosen path runs.
 */
export function brief(p) {
	return `Before you scaffold, build, install, reload or write anything, ask me one question with the wizard tool (mcp__helenite__wizard) and wait for my answer: "How should this ${NOUN[p.kind]} go ahead?"
- Quick start: build it now, following the brief's steps in order.
- Add to queue: write the brief as one ticket in the work queue, and build nothing.

Then do only the path I choose. Nothing from the other path runs.

Quick start: do every step of the brief below, in order.

Add to queue: call queue_add once, with the title "${initiativeTitle(p)}" and the brief between <brief> and </brief> (without those tags), word for word, as its body. Then reply with the new ticket's id and stop. Do not scaffold, write, build, install, reload or check anything.

<brief>
${briefTask(p)}
</brief>`;
}

/** The ticket's title for what `p` makes. */
export const initiativeTitle = (p) => `Make the ${NOUN[p.kind]} ${p.name}`;

/**
 * The message an agent session gets from Make it (HELENITE-421): file the brief as one initiative in the work queue and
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
