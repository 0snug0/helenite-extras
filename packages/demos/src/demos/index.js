// The demos by name. Each is data only (see frame.js); sample content is made up and names nobody.
import activities from "./activities.js";
import agent from "./agent.js";
import build from "./build.js";
import groceries from "./groceries.js";
import mobile from "./mobile.js";
import plugin from "./plugin.js";
import queue from "./queue.js";
import recipes from "./recipes.js";
import theme from "./theme.js";
import webapp from "./webapp.js";
import widget from "./widget.js";
import write from "./write.js";

export const DEMOS = { write, agent, queue, build, theme, widget, plugin, webapp, recipes, activities, groceries, mobile };
export const DEMO_NAMES = Object.keys(DEMOS);
