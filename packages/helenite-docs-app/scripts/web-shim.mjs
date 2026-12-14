// Before build:web: writes what the web export is made with into src/web/ (git-ignored): the web shim (web.js, the
// template's, copied) and helenite.css (the design system and the base theme, as create-helenite gives a new project).
// A scaffolded docs project has both in its source; Helenite Docs takes them fresh from this checkout on every export.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { webStyles } from "../../create-helenite/assets.mjs";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const to = join(project, "src/web");
mkdirSync(to, { recursive: true });
copyFileSync(join(project, "../create-helenite/templates/web/src/web/web.js"), join(to, "web.js"));
writeFileSync(join(to, "helenite.css"), webStyles());
