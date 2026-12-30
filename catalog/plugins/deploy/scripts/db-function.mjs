// Writes the Edge Function in front of an app's database, as Deploy puts it online for the sample app, to
// node_modules/.cache/db-function.ts, for scripts/supabase-stack.mjs.
import fs from 'node:fs';
import { pageScript } from '../build.config.mjs';

const text = await pageScript('db-function');
fs.mkdirSync('node_modules/.cache', { recursive: true });
fs.writeFileSync('node_modules/.cache/db-function.ts', `const HELENITE_APP = "reading-list";\nconst HELENITE_KEYS = "HELENITE_READING_LIST_KEYS";\n${text}`);
