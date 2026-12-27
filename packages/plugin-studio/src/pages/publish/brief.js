// The `create-helenite --submit` command for a listing, and the message the Submit button hands the agent. No DOM.
import { quote } from "../../create/model.js";

export const splitLinks = (text) => String(text ?? "").split(/[\s,]+/).filter(Boolean);

/** The listing's saved fields as the registry's functions take them. */
export const valuesOf = (fields) => ({
	repo: fields.repo.trim(), author: fields.author.trim(), category: fields.category, screenshots: splitLinks(fields.screenshots),
});

/** The form's starting values: for a listed entry its own (the original screenshot links, not the Hub's copies). */
export function fieldsOf(project, listed) {
	return {
		repo: listed?.repo ?? "",
		author: listed?.author ?? project.manifest.author ?? "",
		category: listed?.categories?.[0] ?? "",
		screenshots: (listed?.screenshotSources ?? listed?.screenshots ?? []).join(" "),
	};
}

/**
 * The flags of the command. For a listed entry only what the form changed: the command keeps the rest of the entry as
 * it is, and an empty screenshot link removes them.
 */
function flags(fields, { inRepo, before }) {
	const now = valuesOf(fields);
	const was = before ? valuesOf(before) : null;
	const out = [];
	for (const key of ["repo", "author", "category"]) {
		if (key === "repo" && inRepo) continue;
		if (now[key] && now[key] !== was?.[key]) out.push(`--${key} ${quote(now[key])}`);
	}
	if (was && now.screenshots.join(" ") === was.screenshots.join(" ")) return out;
	if (now.screenshots.length) out.push(...now.screenshots.map((url) => `--screenshot ${quote(url)}`));
	else if (was) out.push("--screenshot ''");
	return out;
}

/** Run from the vault's folder. */
export const submitCommand = (folder, fields, options) =>
	["npx -y create-helenite@latest --submit", quote(folder), ...flags(fields, options)].join(" ");

export function submitBrief({ name, id, command, listed }) {
	return [
		`${listed ? "Update the listing of" : "Submit"} “${name}” ${listed ? "on" : "to"} the Helenite Community Hub.`,
		"",
		"1. Run this in the project's folder. It runs the registry's checks and prints the entry JSON and a GitHub link:",
		`   ${command}`,
		"2. If a check fails, fix it and run the command again.",
		`3. ${listed ? "Update" : "Add"} \`registry/${id}.json\` in 0snug0/helenite-extras with the JSON it printed, on a branch.`,
		"4. Ask me before you open the pull request: it is public.",
	].join("\n");
}
