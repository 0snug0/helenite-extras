// The demos by name. Each is data only (see frame.js); sample content is made up and names nobody.
import agent from "./agent.js";
import build from "./build.js";
import plugin from "./plugin.js";
import queue from "./queue.js";
import recipes from "./recipes.js";
import theme from "./theme.js";
import webapp from "./webapp.js";
import widget from "./widget.js";
import write from "./write.js";

export const DEMOS = { write, agent, queue, build, theme, widget, plugin, webapp, recipes };
export const DEMO_NAMES = Object.keys(DEMOS);
