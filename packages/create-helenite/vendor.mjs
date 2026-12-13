// Saves the types, the ui-kit bundle, the multi-page shell and the @helenite packages' version into vendor/, so a packed create-helenite (pnpm pack runs this as prepack)
// works away from a helenite-extras checkout (or extras/ in the app).
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_RULES, designCheckBundle, extrasRoot, heleniteTypes, pagesShell, registryBundle, uiKitBundle, vendorDir, webStyles } from './assets.mjs';
import { releaseVersion } from '../../scripts/release-files.mjs';

mkdirSync(vendorDir, { recursive: true });
writeFileSync(join(vendorDir, 'helenite.d.ts'), heleniteTypes());
// The registry's checks, for --submit (submit.mjs).
writeFileSync(join(vendorDir, 'registry.mjs'), await registryBundle());
writeFileSync(join(vendorDir, 'ui-kit.js'), await uiKitBundle());
const shell = pagesShell();
writeFileSync(join(vendorDir, 'pages-router.js'), shell['router.js']);
writeFileSync(join(vendorDir, 'pages-shell.js'), shell['shell.js']);
writeFileSync(join(vendorDir, 'helenite.css'), webStyles());
// The @helenite packages this same release publishes: a new Vite app or plugin asks for `^` that version (assets.mjs, packagesVersion).
writeFileSync(join(vendorDir, 'packages.json'), `${JSON.stringify({ version: releaseVersion(extrasRoot) }, null, 2)}\n`);
// The code rules, their checker and the build rules, copied into every new project with a package.json (bin.mjs).
for (const rel of CODE_RULES) {
  mkdirSync(join(vendorDir, rel, '..'), { recursive: true });
  copyFileSync(join(extrasRoot, rel), join(vendorDir, rel));
}
// The vault ignore catalog, read by --adopt.
mkdirSync(join(vendorDir, 'rules'), { recursive: true });
copyFileSync(join(extrasRoot, 'rules/vault-gitignore.json'), join(vendorDir, 'rules/vault-gitignore.json'));
// The design-system check, bundled, so a vault without helenite-extras can run it: vendor/scripts/design-check.mjs.
writeFileSync(join(vendorDir, 'scripts/design-check.mjs'), await designCheckBundle());
console.log(`wrote ${vendorDir}/helenite.d.ts, ui-kit.js, pages-router.js, pages-shell.js, registry.mjs, helenite.css, packages.json, scripts/design-check.mjs and ${CODE_RULES.join(', ')}`);
