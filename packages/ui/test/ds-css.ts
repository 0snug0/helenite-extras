// The design-system stylesheet is split into 06*-design-system-*.css parts (a source file stays under 500 lines); tests read it whole.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(__dirname, "../../base-theme/css");

export const designSystemCss = (): string =>
	readdirSync(dir).filter((f) => /^06[a-z]?-design-system.*\.css$/.test(f)).sort().map((f) => readFileSync(resolve(dir, f), "utf8")).join("\n");
