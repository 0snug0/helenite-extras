import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_PREP, TYPES, accountInTitle, classifyInvite, contextOf, customerGuess, hasPrep, listOf, prepArgs, prepReadyText, selfOf } from "../src/lib/meetingtype.js";

// Made-up people and domains: example.com is "us", the rest are customers, a partner, candidates and calendars.
const ME = "me@example.com";
const us = (...names) => names.map((n) => `${n}@example.com`);
const GROUP = "c_0123456789abcdefghij@group.calendar.google.com";
const opts = { internalDomains: ["example.com"], partnerDomains: "reseller.test", self: ME, accountNames: ["Acme Rentals", "Fal.ai", "Bridgeco"] };
const ev = (title, attendees = [], organizer = ME, more = {}) => ({ title, attendees, organizer, ...more });

// The 24 invites of the meeting-type test, with the guessed type as the expected one.
const CASES = [
	[1, ev("NorCal Pod Huddle", [ME, ...us("ae", "a", "b", "c", "d")], "ae@example.com"), "pod"],
	[2, ev("Gov + Example", [ME, ...us("a", "b"), "x@agency.gov.test", "y@agency.gov.test", "z@agency.gov.test", "w@agency.gov.test"]), "customer"],
	[3, ev("Gov + Example Kubernetes", [ME, ...us("se"), "x@agency.gov.test", "y@agency.gov.test"], "se@example.com"), "customer"],
	[4, ev("DNS - Focus Time", [ME]), "focus"],
	[5, ev("Me and Pat sync", [ME, "pat@example.com"], "pat@example.com"), "1x1"],
	[6, ev("Prospectco + Example | AI defense", [ME, ...us("se"), "a@prospect.test", "b@prospect.test"], "se@example.com"), "customer"],
	[7, ev("AWS re:Invent: Badge Pick up & Booth Staff All-hands", [ME, ...us("a", "b", "c"), GROUP], GROUP), "event"],
	[8, ev("AWS re:Invent: Opening Reception", [ME, ...us("a", "b"), GROUP], GROUP), "event"],
	[9, ev("Weekly Forecast & Pipeline Review", [ME, ...us("a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l")], "a@example.com"), "team"],
	[10, ev("AI Defense Sales Framework Session #2", [ME, ...us("a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l")], "a@example.com"), "team"],
	[11, ev("2027 Open Enrollment Office Hours", [ME, ...us("hr", "a", "b", "c", "d")], "hr@example.com"), "company"],
	[12, ev("Illuminate GTM: News That Moves the Needle", [ME, GROUP], GROUP), "company"],
	[13, ev("Me and Sam | Meet & Greet", [ME, "sam@example.com"]), "1x1"],
	[14, ev("Me _ Alex quick sync for meetings", [ME, "alex@example.com"], "alex@example.com"), "1x1"],
	[15, ev("acme rentals internal planning", [ME, "ae@example.com"]), "customer-internal"],
	[16, ev("Acme Rentals Follow Up", [ME, ...us("ae"), "a@acmerentals.test", "b@acmerentals.test", "c@reseller.test", "d@reseller.test"]), "customer"],
	[17, ev("Fal.ai containerd question", []), "customer-internal"],
	[18, ev("Bridgeco runtime security demo", []), "customer"],
	[19, ev("University Team Sync and Platform Overview", [ME, ...us("ae"), "a@univ.test", "b@univ.test"]), "customer"],
	[20, ev("Panel Interview - Senior Enterprise Account Executive", [ME, ...us("a", "b", "c", "d", "e"), "cand@gmail.com"], "a@example.com"), "interview"],
	[21, ev("Panel Interview Debrief - Senior Enterprise AE", [ME, ...us("a", "b", "c", "d", "e")], "a@example.com"), "interview"],
	[22, ev("Interview with Example | Next Step", [ME, "rec@example.com", "cand@gmail.com"], "rec@example.com"), "interview"],
	[23, ev("AWS re:Invent 'Know before you go'", [ME, ...us("a", "b"), "ops@eventagency.test"], "a@example.com"), "event"],
	[24, ev("Zoom Meeting", []), "unknown"],
];

for (const [n, invite, want] of CASES) {
	test(`meeting type ${n}: ${invite.title} is ${want}`, () => assert.equal(classifyInvite(invite, opts), want));
}

test("an event's kind wins over the invite; an unknown kind is ignored", () => {
	assert.equal(classifyInvite(ev("Zoom Meeting", [], ME, { kind: "partner" }), opts), "partner");
	assert.equal(classifyInvite(ev("Zoom Meeting", [], ME, { kind: "nope" }), opts), "unknown");
});

test("partners: a partner domain alone is a partner meeting; with a customer it is the customer's", () => {
	assert.equal(classifyInvite(ev("Quarterly sync", [ME, "a@reseller.test"]), opts), "partner");
	assert.equal(classifyInvite(ev("Quarterly sync", [ME, "a@reseller.test", "b@customer.test"]), opts), "customer");
});

test("without internal domains, the calendar's own domain is the internal one", () => {
	assert.equal(classifyInvite(ev("Sync", [ME, "pat@example.com"]), { self: ME }), "1x1");
	assert.equal(classifyInvite(ev("Sync", [ME, "pat@other.test"]), { self: ME }), "customer");
});

test("the schedule's account makes an internal meeting about a customer", () => {
	assert.equal(classifyInvite(ev("Planning", [ME, "ae@example.com"], ME, { account: "Acme Rentals" }), opts), "customer-internal");
});

test("lists, self and account names in titles", () => {
	assert.deepEqual(listOf(" A.com, b.com ,"), ["a.com", "b.com"]);
	assert.deepEqual(listOf(["X.com"]), ["x.com"]);
	assert.deepEqual(listOf(""), []);
	assert.equal(selfOf([{ attendees: [ME, "a@example.com", GROUP] }, { attendees: [ME, GROUP] }, { attendees: [] }]), ME);
	assert.equal(accountInTitle("ruby internal planning", ["Ruby"]), "Ruby");
	assert.equal(accountInTitle("Rubyist duty", ["Ruby"]), "");
	assert.equal(accountInTitle("Hi", ["Hi"]), "");
});

test("the second line: the account, the other person, the pod's organizer, else the type", () => {
	assert.deepEqual(contextOf("customer", {}, { account: "Acme Rentals" }), { icon: "building-2", text: "Acme Rentals" });
	assert.deepEqual(contextOf("customer-internal", {}, { account: "Acme Rentals" }), { icon: "briefcase", text: "Acme Rentals · internal" });
	assert.deepEqual(contextOf("1x1", { attendees: [ME, "pat.lee@example.com"] }, { self: ME }), { icon: "user", text: "1x1 · Pat" });
	assert.deepEqual(contextOf("pod", { organizer: "jordan.ray@example.com" }), { icon: "target", text: "Pod · Jordan" });
	assert.deepEqual(contextOf("interview", {}), { icon: "id-card", text: "Interview" });
	assert.deepEqual(contextOf("nope", {}), { icon: "calendar", text: "Meeting" });
	assert.equal(Object.keys(TYPES).length, 11);
});

test("a customer meeting with no account guesses a name from the customer's domain", () => {
	assert.equal(customerGuess(CASES[1][1], opts), "Agency");
	assert.equal(customerGuess(ev("x", [ME, "a@reseller.test", "b@mail.prospect.co.uk"]), opts), "Prospect");
	assert.equal(customerGuess(ev("x", [ME, "a@gmail.com"]), opts), "");
});

test("Prep: hidden for company and focus only, and the type goes with the request", () => {
	assert.deepEqual([...NO_PREP], ["company", "focus"]);
	for (const t of Object.keys(TYPES)) assert.equal(hasPrep(t), !["company", "focus"].includes(t), t);
	const e = { title: "NorCal Pod Huddle", date: "2026-11-30", start: "11:30" };
	assert.deepEqual(prepArgs(e, { eventId: "abc", type: "pod" }), { eventId: "abc", title: "NorCal Pod Huddle", date: "2026-11-30", start: "11:30", type: "pod" });
	assert.deepEqual(prepArgs(e, { eventId: "abc", account: "Acme", meeting: "Meetings/x.md", type: "customer" }),
		{ eventId: "abc", title: "NorCal Pod Huddle", date: "2026-11-30", start: "11:30", account: "Acme", meeting: "Meetings/x.md", type: "customer" });
	assert.equal("type" in prepArgs(e, { type: "unknown" }), false, "an unknown type is left to the bridge");
	assert.equal("type" in prepArgs(e, { type: "bogus" }), false);
});

test("the prep notice names the type", () => {
	assert.equal(prepReadyText("pod", "Meetings/2026/11/20261130-Pod.md", "Pod"), "Pod prep is ready: 20261130-Pod.md");
	assert.equal(prepReadyText("customer-internal", "", "Acme review"), "Customer-internal prep is ready for Acme review");
	assert.equal(prepReadyText("unknown", "a/b.md", "x"), "Prep is ready: b.md");
});

test("the schedule's kind wins over the invite", () => {
	assert.equal(classifyInvite(ev("Weekly Forecast", [ME, ...us("a", "b")], ME, { kind: "pod" }), opts), "pod");
	assert.equal(classifyInvite(ev("Weekly Forecast", [ME, ...us("a", "b")], ME, { kind: "nonsense" }), opts), "team");
});
