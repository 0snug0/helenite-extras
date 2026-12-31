// The second build (`npm run build:artifact`): the same screens as the Helenite app, for the Claude artifact. Two things
// differ: it starts from src/main-artifact.jsx, and every import of src/data/<file> takes src/data-artifact/<file>, the
// same functions over the artifact's own store. scripts/build-artifact.mjs puts the result into one page.
import { existsSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import base from "./vite.config.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const data = join(here, "src/data");
const twins = join(here, "src/data-artifact");

const artifactData = {
	name: "artifact-data",
	enforce: "pre",
	resolveId(source, importer) {
		if (!importer || !source.startsWith(".") || importer.startsWith(twins + sep)) return null;
		const file = resolve(dirname(importer), source);
		if (!file.startsWith(data + sep)) return null;
		const name = relative(data, file);
		if (!existsSync(join(twins, name))) this.error(`src/data-artifact/${name} is missing: give it the functions src/data/${name} exports, over the artifact's store.`);
		return join(twins, name);
	},
};

export default defineConfig({
	...base,
	plugins: [artifactData, ...base.plugins],
	build: { ...base.build, lib: { ...base.build.lib, entry: "src/main-artifact.jsx" }, outDir: join(here, "artifact/.build"), emptyOutDir: true },
});
