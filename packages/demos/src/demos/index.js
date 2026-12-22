// The demos by name. Each is data only (see frame.js); sample content is made up and names nobody.
import activities from "./activities.js";
import agent from "./agent.js";
import build from "./build.js";
import chores from "./chores.js";
import groceries from "./groceries.js";
import mobile from "./mobile.js";
import queue from "./queue.js";
import recipes from "./recipes.js";
import write from "./write.js";

export const DEMOS = { write, agent, queue, build, recipes, activities, groceries, chores, mobile };
export const DEMO_NAMES = Object.keys(DEMOS);
