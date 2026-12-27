// Text people read says "project", never "vault" (rule `words`). Code, ids, file formats, logs and the plugin API keep
// `vault`, and so does what Obsidian names itself ("Obsidian vault").
import * as rules from "./rules.js";

const WORD = /(?<![\w./\\<:-])vaults?(?![\w/\\>-]|[.:]\w|: [\[{])/i;
const OBSIDIAN = /obsidian(['’]s)? vaults?/gi;
/** Calls whose strings no one reads: logs, and lookups by name. */
const UNREAD = /(^|\.)(console\.\w+|log|warn|debug|trace|info|require|import|on|off|emit|send|invoke|handle)$|log(ger)?\.\w+$/i;

/** Whether a string is a sentence or a label with the word in it, not an id, a path or a key. */
export function saysVault(text) {
	const s = text.replace(OBSIDIAN, "").trim();
	return WORD.test(s) && (/\s/.test(s) || /^Vaults?\b/.test(s));
}

const finding = () => ({
	rule: "words",
	// hel-ignore words: the finding names the word.
	message: "Text people read says “vault”",
	use: { text: "Say “project”, the project's name or “All projects”", ds: null },
});

/** A finding for a string in code, or null. `call` is the dotted name of the call it is an argument of. */
export const wordsInCode = (text, call) => (saysVault(text) && !UNREAD.test(call) ? finding() : null);

/** The lines of a manifest whose name or description says it. */
export function wordsInManifest(path, text) {
	const lines = text.split("\n");
	const field = /^\s*"?(name|title|description|label|desc)"?\s*:\s*(.*)$/i;
	return lines.flatMap((l, i) => {
		const m = field.exec(l);
		return m && saysVault(m[2].replace(/^["']|["'],?$/g, "")) ? [{ file: path, line: i + 1, ...finding() }] : [];
	});
}
