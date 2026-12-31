#!/usr/bin/env node
// `npm run build:artifact`: writes artifact/index.html, the whole app as one page that loads nothing from anywhere, to
// publish as a Claude artifact. The stylesheet is Helenite's design system (src/web/helenite.css, light or dark by the
// visitor's system) and then the app's own CSS. It came with the app from create-helenite and needs no change.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const built = join(project, "artifact/.build");
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

await build({ configFile: join(project, "vite.artifact.config.mjs"), root: project, logLevel: "warn" });

const manifest = read(join(project, "app.md"));
const field = (name) => (new RegExp(`^${name}:\\s*(.*)$`, "m").exec(manifest)?.[1] ?? "").trim().replace(/^"(.*)"$/, (_, v) => JSON.parse(`"${v}"`));
const title = field("name") || "App";
// A closing tag inside the code or the CSS would end its element early.
const script = read(join(built, "view.js")).replace(/<\/(script)/gi, "<\\/$1").replaceAll("<!--", "<\\!--");
const css = `${read(join(project, "src/web/helenite.css"))}\n${read(join(built, "view.css"))}`.replace(/<\/(style)/gi, "<\\/$1");

writeFileSync(join(project, "artifact/index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="claude:search" content="${escape(field("description") || title)}">
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
<script type="module">
${script}
</script>
</body>
</html>
`);
rmSync(built, { recursive: true, force: true });
console.log("build:artifact: wrote artifact/index.html");
