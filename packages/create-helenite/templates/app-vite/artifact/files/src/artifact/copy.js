// The Helenite copy of an artifact takes no entries.
export const REFUSED = "This is a copy of your artifact. Add it in the artifact.";

const refuse = async () => { throw new Error(REFUSED); };

/** `second` is the api of an app, or the ctx of a page (`{ api, ... }`). */
export function asCopy(second, link) {
	if (!link.url) return second;
	const api = second?.api ?? second;
	const copy = { ...api, db: api.db && { ...api.db, run: refuse, batch: refuse } };
	return second?.api ? { ...second, api: copy } : copy;
}
