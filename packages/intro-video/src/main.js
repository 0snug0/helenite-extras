// The composition's script: draws the stage, then gives HyperFrames the timeline (`window.__timelines`).
import { setBridge } from "@helenite/ui-kit";
import * as lucide from "lucide";
import "@helenite/demos/demos.css";
import "./style.css";
import { draw } from "./draw.js";
import { animate } from "./timeline.js";
import { themeCss } from "./themes.js";

// The kit draws its own icons and asks the host for the rest: here Lucide's package answers.
const shapes = lucide.icons ?? lucide;
const pascal = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const shapeOf = (name) => shapes[pascal(name)]?.map(([tag, attrs]) => [tag, Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)]))]);
setBridge({ ui: { icons: async (names) => Object.fromEntries(names.map((n) => [n, shapeOf(n)]).filter(([, s]) => s)) } });

// The face comes with the page, but a browser reads it only when asked, and the timeline measures the text.
await Promise.all(["400", "600", "700"].map((weight) => document.fonts.load(`${weight} 16px Inter`)));
document.head.appendChild(document.createElement("style")).textContent = themeCss();
const stage = document.getElementById("stage");
const drawn = draw(stage);
await new Promise((done) => setTimeout(done, 0)); // the icons above answer
window.__timelines = window.__timelines ?? {};
window.__timelines.intro = animate(drawn, { poster: stage.dataset.poster === "true" });
