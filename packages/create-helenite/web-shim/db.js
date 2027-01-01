// `api.db` at a Helenite address. The page around the sealed frame passes each call to the relay (`db.state`, `db.batch`):
// docs/dev/app-database-hosts.md, "A database at Helenite". Nothing is kept here as if it were saved, and nothing waits to
// be saved later. A change is only sent over a connection that was there a moment ago, so one that is refused did not happen.
import { stripOf } from "./strip.js";
import { failed, planOf, reached, referrers } from "./sql.js";

/** How often the page looks for what others changed, while it is in front. */
const LOOK_EVERY_MS = 15_000;
/** After this long without an answer, a change first checks the connection. */
const PAUSE_MS = 20_000;
/** The most that check may take: a phone that just woke up says so soon. */
const CHECK_MS = 3_000;
const STATE_MS = 5_000;
/** The page around the frame gives up after 10 seconds, so this ends only a call that page never answers. */
const CALL_MS = 12_000;

const MOVING = "This app's data is being moved. You can look now, and change it in a few minutes.";
const UNSURE = "The connection was lost. This may have been saved or not: look before you try again.";
const PROBLEMS = { offline: "offline", lost: "offline", "no-session": "signed-out", "not-invited": "removed", moved: "moved" };
const STRIPS = {
	offline: { text: "No connection. You can look, but nothing you change is saved.", button: "Try again" },
	"signed-out": { text: "You are signed out. Sign in to go on.", button: "Sign in" },
	removed: { text: "You cannot open this app any more. Ask its owner to let you in again." },
	moved: { text: "This app's data was moved. Reload to open it where it is now.", button: "Reload" },
};
/** The gateway's codes as an app knows them from the Mac; any other is `failed`. */
const CODES = { held: "busy", loading: "busy", busy: "busy", "no-database": "unavailable", unavailable: "unavailable" };
for (const same of ["constraint", "bad-request", "not-portable", "too-large", "over-limit", "timeout"]) CODES[same] = same;
/** Codes the page around the frame gives by itself: they say nothing about the connection being there. */
const NOT_HEARD = ["offline", "lost", "unavailable"];

/** `promise`, or a `lost` after `ms`. */
const within = (win, ms, promise) => new Promise((ok, fail) => {
	const timer = win.setTimeout(() => fail(failed("lost", "No answer.")), ms);
	promise.then(ok, fail).finally(() => win.clearTimeout(timer));
});

export function databaseOf(win, page) {
	const own = {
		id: () => uuid(win.crypto ?? globalThis.crypto),
		now: () => new Date().toISOString(),
	};
	if (!page) {
		const none = async () => { throw failed("unavailable", "This app's data can only be opened at its Helenite address, or in Helenite."); };
		return { query: none, run: none, batch: none, request: none, onChange: () => () => {}, ...own };
	}

	const doc = win.document;
	const strip = stripOf(win);
	const listeners = new Set();
	/** A key of STRIPS while the app cannot be used. */
	let problem = null;
	let heardAt = 0;
	/** The change counts last heard of, our own changes included. */
	let seen = null;
	/** Which tables refer to which, once a change needed to know, and the migration that was at. */
	let refs = null;
	let wantRefs = false;
	let migration = null;
	let looking = null;
	let first = null;
	let timer = null;
	/** Changes and looks take turns, so that a change of our own is never taken for someone else's. */
	let tail = Promise.resolve();
	const inTurn = (work) => {
		const done = tail.then(() => work());
		tail = done.catch(() => {});
		return done;
	};

	const tell = (tables) => { for (const cb of [...listeners]) { try { cb({ tables }); } catch (e) { console.error(e); } } };
	const reload = () => page.send({ type: "load", path: page.path });
	const refusal = (changing) => failed("unavailable", problem === "offline" ? `No connection.${changing ? " Nothing was saved." : ""}` : STRIPS[problem].text);

	/** Takes in how things are: a problem puts the strip up, none takes it away. True when there was one and it is over. */
	function be(next) {
		if (next === problem) return false;
		problem = next;
		const { text, button } = STRIPS[next] ?? {};
		strip.show(next && { text, action: button && { text: button, run: next === "offline" ? look : reload } });
		plan();
		if (next) return false;
		// Everything may be different from what is on screen.
		tell(null);
		return true;
	}

	async function ask(method, args, ms) {
		try {
			const value = await within(win, ms, page.call(method, args));
			heardAt = Date.now();
			return value;
		} catch (e) {
			if (!NOT_HEARD.includes(e.code)) heardAt = Date.now();
			throw e;
		}
	}

	/** Takes in a state: counts that moved are changes someone else made. */
	function note(s) {
		if (s.phase === "closed") return void be("moved");
		if (s.migration !== migration) refs = null;
		migration = s.migration;
		if (s.tables) refs = referrers(s.tables);
		const before = seen;
		seen = { ...s.changes };
		if (be(null) || !before) return;
		const moved = Object.keys(seen).filter((t) => seen[t] !== before[t]);
		if (moved.length) tell(moved);
	}

	/** Asks how the database is, again after a lost answer. Gives the error, if any; never throws. */
	async function lookNow(tries = problem === "offline" ? 1 : 2) {
		try {
			note(await ask("db.state", wantRefs && !refs ? { schema: true } : {}, STATE_MS));
			return null;
		} catch (e) {
			if (e.code === "lost" && tries > 1) return lookNow(tries - 1);
			be(PROBLEMS[e.code] ?? null);
			return e;
		}
	}
	const look = () => (looking ??= inTurn(lookNow).finally(() => { looking = null; plan(); }));

	/** The next look: while someone listens or the strip is up, and the page is in front. */
	function plan() {
		win.clearTimeout(timer);
		timer = null;
		if ((listeners.size || problem) && doc.visibilityState !== "hidden") timer = win.setTimeout(look, LOOK_EVERY_MS);
	}

	/** The first look comes before the first rows, so that no change between the two is missed. */
	function begin() {
		if (first) return first;
		doc.addEventListener("visibilitychange", () => {
			if (doc.visibilityState !== "hidden" && (listeners.size || problem)) look();
			else plan();
		});
		win.addEventListener("offline", () => be("offline"));
		win.addEventListener("online", look);
		return (first = look());
	}

	/** What the app is told of a refusal, which may also put the strip up. */
	function said(e, changing) {
		be(PROBLEMS[e.code] ?? null);
		if (problem) return refusal(changing);
		if (e.code === "held") return failed("busy", MOVING);
		if (e.code === "loading") return failed("busy", "This app's data is being moved. Try again in a few minutes.");
		return failed(CODES[e.code] ?? "failed", e.message);
	}

	async function read(statements) {
		const begun = first !== null;
		await begin();
		if (problem && begun) await look();
		if (problem) throw refusal(false);
		try {
			return (await ask("db.batch", { statements, tables: [] }, CALL_MS)).results;
		} catch (e) {
			if (e.code !== "lost") throw said(e, false);
			// Late, but the database is there: it was this question that took too long.
			await inTurn(() => lookNow(1));
			throw problem ? refusal(false) : failed("timeout", "No answer after 10 seconds: ask for less at once.");
		}
	}

	/** Before a change: the connection is there, and it is known which tables refer to which. */
	async function prepare() {
		const paused = () => Date.now() - heardAt > PAUSE_MS;
		wantRefs = true;
		let error = null;
		const ready = (async () => {
			await begin();
			// Twice at most: a look that was on its way did not ask for the tables.
			for (let i = 0; i < 2 && !problem && (!refs || paused()); i++) error = await look();
		})();
		// `lost` here is the check that took too long: nothing was sent yet.
		await within(win, heardAt && paused() ? CHECK_MS : CALL_MS, ready).catch(() => be("offline"));
		if (problem) throw refusal(true);
		if (!refs) throw said(error, true);
	}

	async function change({ statements, changed }) {
		if (problem) throw refusal(true);
		await prepare();
		return inTurn(async () => {
			if (problem) throw refusal(true);
			const tables = reached(changed, refs ?? {});
			let results;
			try {
				({ results } = await ask("db.batch", { statements, tables }, CALL_MS));
			} catch (e) {
				if (e.code !== "lost") throw said(e, true);
				await lookNow(1);
				throw failed("unavailable", UNSURE);
			}
			if (seen) for (const t of tables) seen[t] = (seen[t] ?? 0) + 1;
			tell(tables);
			return results;
		});
	}

	/**
	 * In an app whose people have roles, what someone asks of its owner's computer: the relay checks the role and writes the
	 * row. One that got no answer is sent again under its own id, which counts once.
	 */
	async function request(asked) {
		if (problem) await look();
		if (problem) throw refusal(true);
		const once = () => inTurn(() => ask("request", asked, CALL_MS));
		try {
			await once().catch((e) => { if (e.code !== "lost") throw e; return once(); });
		} catch (e) {
			throw said(e, true);
		}
		if (seen) seen.requests = (seen.requests ?? 0) + 1;
		tell(["requests"]);
	}

	const send = async (statements, use) => {
		const planned = planOf(statements, use);
		return planned.changed.length ? change(planned) : read(planned.statements);
	};
	return {
		query: async (sql, params) => (await send([[sql, params]], "query"))[0],
		run: async (sql, params) => (await send([[sql, params]], "run"))[0],
		batch: (statements) => send(statements, "batch"),
		request,
		onChange(cb) {
			if (typeof cb !== "function") return () => {};
			listeners.add(cb);
			begin();
			plan();
			return () => { listeners.delete(cb); plan(); };
		},
		...own,
	};
}

/** `crypto.randomUUID`, also where the address is not https (a relay on this computer). */
function uuid(crypto) {
	if (crypto.randomUUID) return crypto.randomUUID();
	const b = crypto.getRandomValues(new Uint8Array(16));
	b[6] = (b[6] & 0x0f) | 0x40;
	b[8] = (b[8] & 0x3f) | 0x80;
	const hex = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
	return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

/** `api.visitor()`: always an answer, so an app never has to check for nothing. `role` only where people have one. */
export const visitorOf = (page) => async () => {
	const who = await page?.call("visitor").catch(() => null);
	return { email: who?.email ?? null, owner: who?.owner === true, ...(who?.role ? { role: who.role } : {}) };
};
