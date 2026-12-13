// What the Publish page reads of a project, through api.vault: the release files (packages/registry says which), and
// whether the vault is helenite-extras, whose own items are listed by folder. No DOM.
import { listedByFolder, readProject } from "@helenite/registry";
import { inside, listGlob } from "../../check/projects.js";

/** The project's folder relative to helenite-extras, when the registry lists it by folder; else null. */
async function inRepoFolder(api, folder) {
	const base = folder.startsWith("extras/") ? "extras/" : "";
	const rel = folder.slice(base.length);
	if (!listedByFolder(rel)) return null;
	try {
		if (JSON.parse(await api.vault.read(`${base}package.json`)).name !== "helenite-extras") return null;
	} catch {
		return null;
	}
	const license = (await api.vault.list(`${base}LICENSE*`))[0] ?? null;
	return { rel, license };
}

/** readProject's result, plus `inRepo` (the folder it is listed by, or null). */
export async function readFolder(api, { folder }) {
	const [all, repo] = await Promise.all([api.vault.list(listGlob(folder)), inRepoFolder(api, folder)]);
	const project = await readProject({
		paths: inside(all, folder),
		read: (path) => api.vault.read(`${folder}/${path}`),
		license: repo?.license ?? null,
	});
	return { ...project, inRepo: repo?.rel ?? null };
}
