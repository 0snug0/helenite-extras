// What the Check page reads: the projects it may offer and one project's files, through api.vault. The rules themselves
// are src/check (scripts/design-check.mjs runs the same ones). No DOM.
import { check, kindOf, sources } from "../../check/index.js";
import { ROOTS, inside, listGlob, projects } from "../../check/projects.js";

const SOURCE = /\.(css|js|mjs|ts|tsx|jsx)$/;
/** Files read at once: a project can hold hundreds. */
const BATCH = 16;

/** Every project in the folders the page looks in. */
export async function findProjects(api) {
	const found = await Promise.all(ROOTS.map((root) => api.vault.list(`${root}/**`)));
	return projects(found.flat());
}

/** The project's files, as the script reads them. A file that cannot be read is named, not fatal. */
async function read(api, project) {
	const paths = inside(await api.vault.list(listGlob(project.folder)), project.folder);
	const names = sources(paths).filter((p) => SOURCE.test(p));
	const files = [];
	const unread = [];
	for (let i = 0; i < names.length; i += BATCH) {
		await Promise.all(names.slice(i, i + BATCH).map(async (path) => {
			try {
				files.push({ path, text: await api.vault.read(`${project.folder}/${path}`) });
			} catch {
				unread.push(path);
			}
		}));
	}
	return { kind: kindOf(paths), files, unread };
}

/** `{ project, result, unread }` for one project: `result` is check()'s `{ findings, ignored, checked, failed }`. */
export async function checkProject(api, project) {
	const { kind, files, unread } = await read(api, project);
	return { project: { ...project, kind }, result: check({ kind, files }), unread };
}

export const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
