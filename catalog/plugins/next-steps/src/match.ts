// Which published plugin a step asks for. Pure: the step's text and the catalog's plugins, nothing else.

export interface PublishedPlugin {
  id: string;
  name: string;
}

export const NOT_RELEASED = 'not-released';

// "install", "add" or "turn on", maybe "or update", "the" and a quote or bold mark, then the name.
const BEFORE = String.raw`\b(?:[Ii]nstall|[Aa]dd|[Tt]urn on)(?:\s+(?:or|and)\s+(?:update|enable|turn on))?(?:\s+the)?\s+["'“‘*_\x60\[]*`;
const AFTER = String.raw`(?![\p{L}\p{N}_-])`;

const literal = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether a step asks for something to be installed at all: the only reason to read what is published. */
export const asksToInstall = (text: string): boolean => /\b(?:install|add|turn on)\b/i.test(text);

/**
 * A plugin's id when the step names it right after the verb, with its capitals: the longest name wins.
 * NOT_RELEASED when the step speaks of installing and of a release and no published plugin is mentioned.
 */
export function whichPlugin(text: string, plugins: readonly PublishedPlugin[]): string | null {
  let best: PublishedPlugin | null = null;
  for (const p of plugins) {
    if (best && p.name.length <= best.name.length) continue;
    if (new RegExp(BEFORE + literal(p.name) + AFTER, 'u').test(text)) best = p;
  }
  if (best) return best.id;
  if (!/\binstall\b/i.test(text) || !/\breleased?\b/i.test(text)) return null;
  const mentioned = plugins.some((p) => new RegExp(String.raw`(?<![\p{L}\p{N}_-])` + literal(p.name) + AFTER, 'u').test(text));
  return mentioned ? null : NOT_RELEASED;
}
