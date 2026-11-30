import { test } from "node:test";
import assert from "node:assert/strict";
import { RequestError, requestId, requestOf, sendRequest } from "../src/lib/requests.js";

/** A fake api whose vault is a Map, and a clock that moves only when the client sleeps. */
function fake({ bridge } = {}) {
	const files = new Map();
	let t = Date.UTC(2026, 10, 30, 17, 0, 0);
	let polls = 0;
	const api = {
		vault: {
			async write(path, text) { files.set(path, text); },
			async read(path) { if (!files.has(path)) throw new Error(`not found: ${path}`); return files.get(path); },
		},
	};
	const sleep = async (ms) => { t += ms; polls++; bridge?.({ files, polls, t }); };
	return { api, files, o: { now: () => t, sleep, random: () => 0.123456789 }, polls: () => polls };
}

const requestIn = (files) => JSON.parse([...files].find(([p]) => !p.endsWith(".result.json"))[1]);
const answer = (files, result) => { const r = requestIn(files); files.set(`System/Requests/${r.id}.result.json`, JSON.stringify({ id: r.id, ...result })); };

test("ids are the time and six random characters; requests check their action and args", () => {
	assert.match(requestId(1764522000000, () => 0.5), /^1764522000000-[a-z0-9]{6}$/);
	assert.deepEqual(requestOf("1-abcdef", "prep", { eventId: "e", title: "T", date: "2026-11-30", start: "13:30" }, new Date(0)),
		{ id: "1-abcdef", action: "prep", args: { eventId: "e", title: "T", date: "2026-11-30", start: "13:30" }, createdAt: "1970-01-01T00:00:00.000Z" });
	assert.throws(() => requestOf("1-a", "rm-rf", {}), (e) => e instanceof RequestError && e.code === "bad-request");
	assert.throws(() => requestOf("1-a", "triage", { path: "x" }), /does not take path/);
});

test("writes the request, waits through running, resolves with the output", async () => {
	let running = 0;
	const f = fake({ bridge: ({ files, polls }) => {
		if (polls === 1) answer(files, { status: "running" });
		if (polls === 3) answer(files, { status: "ok", output: { path: "Meetings/x.md" }, finishedAt: "2026-11-30T17:00:03Z" });
	} });
	const out = await sendRequest(f.api, "combine-parts", { path: "Meetings/x 2.md" }, { ...f.o, onRunning: () => running++ });
	assert.deepEqual(out, { path: "Meetings/x.md" });
	assert.equal(running, 1);
	const req = requestIn(f.files);
	assert.equal(req.action, "combine-parts");
	assert.deepEqual(req.args, { path: "Meetings/x 2.md" });
	assert.equal(req.createdAt, "2026-11-30T17:00:00.000Z");
	assert.ok(f.files.has(`System/Requests/${req.id}.json`));
});

test("an error result rejects with its message", async () => {
	const f = fake({ bridge: ({ files }) => answer(files, { status: "error", output: "script exited 2" }) });
	await assert.rejects(sendRequest(f.api, "triage", {}, f.o), (e) => e.code === "error" && e.message === "script exited 2");
});

test("no result within five seconds: the bridge is not running", async () => {
	const f = fake();
	await assert.rejects(sendRequest(f.api, "followups", {}, f.o), (e) => e.code === "bridge-missing" && /Work Bridge isn't running/.test(e.message));
	assert.equal(f.polls(), 5);
});

test("running but never done: times out after 180 seconds", async () => {
	const f = fake({ bridge: ({ files, polls }) => { if (polls === 2) answer(files, { status: "running" }); } });
	await assert.rejects(sendRequest(f.api, "find-duplicates", {}, f.o), (e) => e.code === "timeout");
	assert.equal(f.polls(), 180);
});

test("a half-written result is read again; another request's result is ignored; the folder is a setting", async () => {
	const f = fake({ bridge: ({ files, polls }) => {
		const r = requestIn(files);
		const at = `Other/Requests/${r.id}.result.json`;
		if (polls === 1) files.set(at, '{"id":');
		if (polls === 2) files.set(at, JSON.stringify({ id: "someone-else", status: "ok", output: 1 }));
		if (polls === 3) files.set(at, JSON.stringify({ id: r.id, status: "ok", output: 2 }));
	} });
	assert.equal(await sendRequest(f.api, "summarize", { path: "Reviews/2026-W48.md" }, { ...f.o, folder: "Other/Requests/", bridgeMs: 10_000 }), 2);
});

test("prep takes the account, the meeting note and the type", () => {
	const args = { eventId: "e", title: "T", date: "2026-11-30", start: "13:30", account: "Acme", meeting: "Meetings/x.md", type: "customer" };
	assert.deepEqual(requestOf("1-abcdef", "prep", args, new Date(0)).args, args);
});
