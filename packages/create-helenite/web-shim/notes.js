// Notes on the web: a read-only copy from `data.json`.

/** A glob over vault paths as the desktop reads one (`**`, `*`, `?`, `{a,b}`, `[abc]`). */
function globToRegExp(glob) {
	let out = "";
	let braces = 0;
	for (let i = 0; i < glob.length; i++) {
		const c = glob[i];
		if (c === "*" && glob[i + 1] === "*" && (i === 0 || glob[i - 1] === "/") && (i + 2 === glob.length || glob[i + 2] === "/")) {
			if (i + 2 === glob.length) { out += ".*"; i += 1; } else { out += "(?:[^/]*/)*"; i += 2; }
		} else if (c === "*") out += "[^/]*";
		else if (c === "?") out += "[^/]";
		else if (c === "{") { braces++; out += "(?:"; }
		else if (c === "}" && braces) { braces--; out += ")"; }
		else if (c === "," && braces) out += "|";
		else if (c === "[" && glob.indexOf("]", i + 2) > i) { const end = glob.indexOf("]", i + 2); out += `[${glob.slice(i + 1, end).replace(/^!/, "^").replace(/\\/g, "\\\\")}]`; i = end; }
		else out += c.replace(/[.+^$()|[\]{}\\]/, "\\$&");
	}
	return new RegExp(`^${out}$`);
}

/** A vault path as the desktop reads it: `./`, `a/../b` and backslashes resolved. */
function normalize(path) {
	const out = [];
	for (const part of String(path).replace(/\\/g, "/").split("/")) {
		if (part === "..") out.pop();
		else if (part && part !== ".") out.push(part);
	}
	return out.join("/");
}

/** The note copy in `data.json`, or null when the page has none (a missing file, or a server's fallback page). */
async function noteCopy(win, url) {
	try {
		const res = await win.fetch(url);
		const data = res.ok ? await res.json() : null;
		return data && Array.isArray(data.notes) ? new Map(data.notes.map((n) => [n.path, n])) : null;
	} catch {
		return null;
	}
}

/** `api.vault` and `api.notes` over the note copy: reads answer from it, writes are refused. */
export function notesApi(win, base) {
	let loading = null;
	const notes = () => (loading ??= noteCopy(win, `${base}data.json`));
	const refuse = async () => {
		const readOnly = await notes();
		throw Object.assign(new Error(readOnly ? "This copy of the notes is read-only." : "There are no notes on the web."), { code: "denied" });
	};
	const sorted = async () => [...((await notes())?.values() ?? [])].sort((a, b) => (a.path < b.path ? -1 : 1));
	return {
		vault: {
			async read(path, opts) {
				const all = await notes();
				if (!all) throw new Error("There are no notes on the web.");
				const note = all.get(normalize(path));
				if (opts?.version === true) return note ? { text: note.text, version: note.version } : { text: null, version: null };
				if (!note) throw Object.assign(new Error(`${path} is not in this published copy.`), { code: "denied" });
				return note.text;
			},
			async list(glob) {
				const re = globToRegExp(String(glob));
				return (await sorted()).map((n) => n.path).filter((p) => re.test(p));
			},
			// The copy holds note text only, so there are no bytes to give.
			readBytes: async () => { throw Object.assign(new Error("Files are not in this published copy."), { code: "unavailable" }); },
			write: refuse,
			writeBytes: refuse,
		},
		notes: {
			async query({ from, where } = {}) {
				const re = globToRegExp(from ?? "**/*.md");
				return (await sorted())
					.filter((n) => n.path.endsWith(".md") && re.test(n.path) && Object.entries(where ?? {}).every(([k, v]) => n.frontmatter?.[k] === v))
					.map((n) => ({ path: n.path, basename: n.path.split("/").pop().replace(/\.md$/, ""), frontmatter: structuredClone(n.frontmatter ?? {}), mtime: n.mtime }));
			},
			update: refuse,
		},
	};
}
