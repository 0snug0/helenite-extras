// Saves the types, the ui-kit bundle and the multi-page shell into vendor/, so a packed create-helenite (pnpm pack runs this as prepack)
// works away from a helenite-extras checkout (or extras/ in the app).
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_RULES, extrasRoot, heleniteTypes, formatSource, pagesShell, uiKitBundle, vendorDir, webStyles } from './assets.mjs';

mkdirSync(vendorDir, { recursive: true });
writeFileSync(join(vendorDir, 'helenite.d.ts'), heleniteTypes());
writeFileSync(join(vendorDir, 'ui-kit.js'), await uiKitBundle());
const shell = pagesShell();
writeFileSync(join(vendorDir, 'format.ts'), formatSource());
writeFileSync(join(vendorDir, 'pages-router.js'), shell['router.js']);
writeFileSync(join(vendorDir, 'pages-shell.js'), shell['shell.js']);
writeFileSync(join(vendorDir, 'helenite.css'), webStyles());
// The code rules, their checker and the build rules, copied into every new project with a package.json (bin.mjs).
for (const rel of CODE_RULES) {
  mkdirSync(join(vendorDir, rel, '..'), { recursive: true });
  copyFileSync(join(extrasRoot, rel), join(vendorDir, rel));
}
console.log(`wrote ${vendorDir}/helenite.d.ts, ui-kit.js, format.ts, pages-router.js, pages-shell.js, helenite.css and ${CODE_RULES.join(', ')}`);
