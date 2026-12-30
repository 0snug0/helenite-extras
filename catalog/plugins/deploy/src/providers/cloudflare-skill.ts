// A skill that tells agents with access to the Cloudflare account which things belong to Deploy.
import { holds } from './cloudflare-made';
import type { Online } from './types';

export const SKILL_PATH = '.claude/skills/deploy-cloudflare/SKILL.md';

export function skillText(online: Online[], listFile: string): string {
  const ours = online.filter((o) => o.provider === 'cloudflare');
  const line = (o: Online) => {
    const parts = [`Worker \`${o.id}\``, ...(o.source.kind === 'app' ? [`D1 database \`${o.id}\``, `Access application \`Helenite: ${o.id}\``] : []), ...(o.source.kind === 'worker' ? holds(o).map((h) => `${h.what} \`${h.name}\``) : []), ...(o.extra?.domain ? [`domain \`${o.extra.domain}\` and its DNS record`] : [])];
    return `- ${parts.join(', ')} (account \`${o.project}\`)`;
  };
  return `---
name: deploy-cloudflare
description: Which Cloudflare resources belong to this project's online apps. Read it before you change anything in a Cloudflare account, through its MCP server, Wrangler or the API.
---

Helenite's Deploy plugin puts apps of this project online and looks after what it makes in Cloudflare. Leave those things alone: do not change, redeploy or delete them, and do not read or write their databases. A change there can open private notes to strangers or lose what people wrote online.

They are listed in \`${listFile}\`, under \`online\`, where \`provider\` is \`cloudflare\`. Read that file first, since the list below is from the day this skill was saved. For each entry, \`id\` is the name of its Worker and its D1 database, \`Helenite: <id>\` is its Access application, and \`extra.domain\` is its own domain.

${ours.length ? ours.map(line).join('\n') : 'Nothing was online on Cloudflare when this was saved.'}

Leave the account's one-time PIN login and its Zero Trust team name as they are too: those apps sign people in with them.

To update an app, change who can open it or take it offline, tell the user to use Deploy in Helenite. Ask the user before any other change in the account.
`;
}
