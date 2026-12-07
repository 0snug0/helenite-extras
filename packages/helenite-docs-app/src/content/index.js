import write from "./write.js";
import agents from "./agents.js";
import ship from "./ship.js";
import build from "./build.js";

/** The four groups, in tab order. Each has an id (the route's `page`), a title, an intro and its features. */
export const GROUPS = [write, agents, ship, build];
export const groupOf = (id) => GROUPS.find((g) => g.id === id) ?? null;
export const featureOf = (group, id) => group?.features.find((f) => f.id === id) ?? null;
