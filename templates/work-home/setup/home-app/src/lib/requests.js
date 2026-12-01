// The request contract: how the app asks for something that needs a shell or another plugin. The app is sandboxed, so it
// only writes a request file; a vault plugin (Work Bridge) runs the allow-listed action and writes the result beside it.
//
//   app writes      <folder>/<id>.json         { "id", "action", "args": {...}, "createdAt": ISO }
//   bridge writes   <folder>/<id>.result.json  { "id", "status": "ok"|"error"|"running", "output": any, "finishedAt" }
//
// The app reads the result every second for up to three minutes. A bridge that has not written a result (at least
// `"status": "running"`) within five seconds is taken as not running. The bridge owns both files: the app cannot
// delete, and leaves them for the bridge to clean up. docs: templates/work-home/README.md, "Requests".

/** The actions a bridge serves, and the args each takes. */
export const ACTIONS = {
	prep: ["eventId", "title", "date", "start", "account", "meeting", "type"],
	triage: [],
	followups: [],
	"combine-parts": ["path"],
	"merge-meetings": ["a", "b"],
	"keep-separate": ["a", "b"],
	"find-duplicates": [],
	"search-accounts": ["query"],
	summarize: ["path"],
};

export const POLL_MS = 1000;
export const TIMEOUT_MS = 180_000;
export const BRIDGE_MS = 5000;

export class RequestError extends Error {
	/** `code`: "bridge-missing", "timeout", "error" (the bridge said so) or "bad-request". */
	constructor(message, code, output) {
		super(message);
		this.name = "RequestError";
		this.code = code;
		this.output = output;
	}
}

/** A request id: the time in milliseconds, a dash and six random letters or digits ("1764530000000-k3f9qz"). */
export function requestId(now = Date.now(), random = Math.random) {
	let tail = "";
	while (tail.length < 6) tail += random().toString(36).slice(2);
	return `${now}-${tail.slice(0, 6)}`;
}

/** The request file's JSON. Unknown actions and args the action does not take are refused. */
export function requestOf(id, action, args = {}, createdAt = new Date()) {
	const allowed = ACTIONS[action];
	if (!allowed) throw new RequestError(`Unknown action "${action}"`, "bad-request");
	const extra = Object.keys(args).filter((k) => !allowed.includes(k));
	if (extra.length) throw new RequestError(`"${action}" does not take ${extra.join(", ")}`, "bad-request");
	return { id, action, args, createdAt: createdAt.toISOString() };
}

const messageOf = (output, action) =>
	typeof output === "string" && output ? output : output?.message ? String(output.message) : `${action} failed`;

/**
 * Sends a request and waits for its result. Resolves with the result's `output` when the status is "ok"; rejects with
 * a RequestError otherwise. `onRunning()` is called once, when the bridge first says it is running.
 * `o.now`, `o.sleep` and `o.random` are for tests.
 */
export async function sendRequest(api, action, args = {}, o = {}) {
	const folder = String(o.folder ?? "System/Requests").replace(/\/+$/, "");
	const now = o.now ?? (() => Date.now());
	const sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
	const pollMs = o.pollMs ?? POLL_MS;
	const timeoutMs = o.timeoutMs ?? TIMEOUT_MS;
	const bridgeMs = o.bridgeMs ?? BRIDGE_MS;
	const id = requestId(now(), o.random);
	const request = requestOf(id, action, args, new Date(now()));
	await api.vault.write(`${folder}/${id}.json`, `${JSON.stringify(request, null, 2)}\n`);
	const started = now();
	let seen = false;
	for (;;) {
		await sleep(pollMs);
		let result = null;
		try { result = JSON.parse(await api.vault.read(`${folder}/${id}.result.json`)); }
		catch { result = null; } // not written yet, or caught half-written: read again next time
		if (result && typeof result === "object" && (result.id === undefined || result.id === id)) {
			if (result.status === "ok") return result.output;
			if (result.status === "error") throw new RequestError(messageOf(result.output, action), "error", result.output);
			if (!seen) { seen = true; o.onRunning?.(); }
		}
		const waited = now() - started;
		if (!seen && waited >= bridgeMs) throw new RequestError("Work Bridge isn't running", "bridge-missing");
		if (waited >= timeoutMs) throw new RequestError(`${action} did not finish in ${Math.round(timeoutMs / 1000)} seconds`, "timeout");
	}
}
