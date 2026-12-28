// The Hub's data: index.json from the registry's site, and the words and links drawn from an entry. Author text is only
// ever returned as text, and a link is only kept when it is https.
import { HUB_URL, hubEntryUrl } from "@helenite/registry/words";

export const HUB = HUB_URL;
const SOURCE = "https://github.com/0snug0/helenite-extras/tree/main/";

export const KINDS = { plugin: "Plugin", app: "App", theme: "Theme", "design-system": "Design system" };
export const BADGES = {
	official: { text: "Official", tone: "success", title: "Lives in the Helenite repository" },
	verified: { text: "Verified", tone: "accent", title: "The maintainer reviewed this exact version" },
	community: { text: "Community", tone: "default", title: "Passed the automated checks" },
};

const list = (v) => (Array.isArray(v) ? v : []);
export const isHttps = (url) => typeof url === "string" && url.startsWith("https://");

/** index.json as the app uses it: entries with a name, their lists always lists, by name. Throws on anything else. */
export function entriesOf(index) {
	if (!index || index.version !== 1 || !Array.isArray(index.entries)) throw new Error("not a registry index");
	return index.entries
		.filter((e) => e && typeof e.id === "string" && typeof e.name === "string")
		.map((e) => ({ ...e, categories: list(e.categories), screenshots: list(e.screenshots), capabilities: list(e.capabilities), findings: list(e.findings), changelog: list(e.changelog) }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

export async function load(api) {
	const res = await api.net.fetch({ url: `${HUB}index.json` });
	if (res.status >= 400) throw new Error(`index.json: ${res.status}`);
	return entriesOf(res.json ?? JSON.parse(res.text));
}

export const linkTo = (entry) => hubEntryUrl(entry.id);

/** Where the item's code and README are. A built folder (dist) is not in git, so its source is the folder above. */
export function sourceOf(entry) {
	if (/^[\w.-]+\/[\w.-]+$/.test(entry.repo ?? "")) return `https://github.com/${entry.repo}`;
	if (typeof entry.path === "string") return `${SOURCE}${entry.path.replace(/\/dist$/, "")}`;
	return null;
}

/** The Community plugins tab that installs an entry, or undefined: Helenite installs plugins, themes and this repository's apps. */
const installTab = (entry) => (entry.kind === "app" && entry.repo ? undefined : { plugin: "Plugins", app: "Apps", theme: "Themes" }[entry.kind]);

/** Whether Community plugins can be opened on the entry: not on the website or in an older Helenite, which lack the call. */
export const canOpenListing = (entry, api) => !entry.deprecated && !!installTab(entry) && typeof api.workspace?.openListing === "function";

/** Opens Community plugins on the entry, where the user installs it. False when the window did not open. */
export async function openListing(entry, api) {
	try {
		return (await api.workspace.openListing(entry.kind, entry.id)) !== false;
	} catch (e) {
		console.warn(e);
		return false;
	}
}

/** How to get it, in words: another repository's app is copied by hand. */
export function installText(entry) {
	const where = installTab(entry);
	if (where) return `To install: in Helenite, open Community plugins, choose ${where} and search “${entry.name}”.`;
	const folder = entry.kind === "app" ? "a new folder under your project's Apps folder" : "your project";
	return `Helenite cannot install this yet. To install: download the files of the latest release on GitHub and copy them into ${folder}.`;
}

/** Only the site's own images load in the app (its `net` origin); the site's build copies the others there. */
export const screenshotsOf = (entry) => entry.screenshots.filter((url) => isHttps(url) && url.startsWith(HUB));
