// The one switch for a public build: `build` in content/site.json, the address it can be downloaded from, read when the
// site is built. Empty until there is one, and then the site leads with the demo and offers no download.
import config from "../../content/site.json";

export const buildUrl = () => (typeof config.build === "string" ? config.build.trim() : "");

/** The docs app (a page of the web export under /docs/). */
export const DOCS = "helenite://app/helenite-docs";
