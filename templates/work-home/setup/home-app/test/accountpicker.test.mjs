// The account picker's matching: the vault's accounts first, Salesforce's after, and what was typed last.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SEARCH_DELAY_MS, pickerRows, rankAccounts } from "../src/components/AccountPicker.js";

const names = ["Acme Corp", "Bridgeco", "Globex", "Initech", "Reacme Labs"];

test("rankAccounts: names that start with the query come before names that only contain it", () => {
	assert.deepEqual(rankAccounts(names, "acme"), ["Acme Corp", "Reacme Labs"]);
	assert.deepEqual(rankAccounts(names, "ACME"), ["Acme Corp", "Reacme Labs"]);
	assert.deepEqual(rankAccounts(names, "zzz"), []);
});

test("rankAccounts: no query lists the first few, and the list is capped", () => {
	assert.deepEqual(rankAccounts(names, ""), names);
	assert.deepEqual(rankAccounts(names, "", 2), ["Acme Corp", "Bridgeco"]);
});

test("pickerRows: vault, then Salesforce names the vault lacks, then the typed text", () => {
	const remote = [{ name: "Acme Corp" }, { name: "Acme Rentals" }, { name: " " }, { name: "acme rentals" }, {}];
	assert.deepEqual(pickerRows({ names, remote, query: "acme" }), [
		{ name: "Acme Corp", source: "vault" },
		{ name: "Reacme Labs", source: "vault" },
		{ name: "Acme Rentals", source: "salesforce" },
		{ name: "acme", source: "typed" },
	]);
});

test("pickerRows: typed text that is already a row is not repeated, and nothing typed adds nothing", () => {
	assert.deepEqual(pickerRows({ names, query: "globex" }).map((r) => r.source), ["vault"]);
	assert.equal(pickerRows({ names, query: "" }).some((r) => r.source === "typed"), false);
});

test("Salesforce is asked a third of a second after typing stops", () => assert.equal(SEARCH_DELAY_MS, 300));
