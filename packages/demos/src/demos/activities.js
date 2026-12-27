// The kids' week, filmed as a video: the week's sports and activities asked for, a Monday to Friday board, a widget with
// today in the daily note and the side panel, then the window narrowed to just today.
import { typeIn } from "../frame.js";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const KIDS = { Mia: "accent", Leo: "success" };
const ticket = (lane, title, kid) => ({ id: lane.toLowerCase(), kind: "ticket", lane, title, chip: { text: kid, tone: KIDS[kid] } });
const WEEK = [ticket("Mon", "Soccer 4:00", "Mia"), ticket("Tue", "Piano 5:00", "Leo"), ticket("Wed", "Swim 4:30", "Mia"), ticket("Thu", "Art 3:30", "Leo"), ticket("Fri", "Soccer game", "Mia")];
const BOARD = { id: "board", kind: "board", label: "Kids this week", lanes: DAYS.map((day) => ({ id: day, title: day })) };
const TODAY = [{ id: "snack", text: "Snack bag" }, { id: "guards", text: "Shin guards" }, { id: "pickup", text: "Pick up 5:15, Oak Park" }];

export default {
	name: "activities",
	label: "Asking Helenite for the kids' week of sports and activities",
	title: "Who is where",
	subtitle: "The kids' week of sports and activities",
	rail: { title: "Project", items: ["Daily note", "Kids week"], active: "Daily note" },
	steps: [
		...typeIn({ id: "ask", kind: "message", side: "end", text: "Show the kids' sports and activities this week" }, { caption: "Ask for the kids' week", ms: 260, rest: 1200 }),
		{
			ms: 3200,
			caption: "Everyone's week on one page",
			rail: { active: "Kids week" },
			remove: ["ask"],
			add: [{ id: "title", kind: "heading", text: "Kids this week" }, BOARD, ...WEEK],
		},
		{ ms: 2200, caption: "Who, what and when, day by day" },
		...typeIn({ id: "want", kind: "message", side: "end", text: "Make a widget of today" }, { caption: "Ask for a widget", ms: 300, rest: 900 }),
		{
			ms: 3200,
			caption: "A widget keeps today in view",
			rail: { active: "Daily note" },
			remove: ["title", "board", "want", ...WEEK.map((item) => item.id)],
			add: [
				{ id: "note", kind: "heading", text: "Daily note" },
				{ id: "today", kind: "widget", title: "Today", options: TODAY, done: [] },
				{ id: "side", kind: "sidepanel", title: "Today", text: "Soccer 4:00, Mia", note: "Pack shin guards" },
			],
		},
		{ ms: 2000, caption: "Tick things off as you pack", set: { today: { done: ["snack"] } } },
		{ ms: 3600, caption: "On a narrow screen, just today", narrow: true, remove: ["side"] },
		{ ms: 3000, caption: "Who is where, at a glance", narrow: false },
	],
};
