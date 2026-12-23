// Mermaid, set up on the first diagram and not when the plugin starts. It works without the page: it turns text into SVG
// text, so a mistake leaves nothing behind.
import type { InitializeConfig, Mermaid } from 'mermaid';
import { readSvg } from './svg';
import type { Mistake } from './mistake';

export type Drawing = { kind: 'diagram'; svg: SVGSVGElement } | { kind: 'empty' } | ({ kind: 'mistake' } & Mistake);
export type ThemeVariables = Record<string, string | string[] | boolean>;

/**
 * What a block may not change. Mermaid ignores these keys in a block's own settings, and `imageLabels` and `linkSchemes`
 * with them. `readSvg` then takes out the links and pictures that `strict` still lets through.
 */
const SAFE: InitializeConfig = { securityLevel: 'strict', imageLabels: false, startOnLoad: false };

let mermaid: Mermaid | undefined;
let drawn = 0;

/** Draws at once when Mermaid has what it needs (so a block drawn again does not flicker), else once it is loaded. */
export function drawDiagram(source: string, themeVariables: ThemeVariables): Drawing | Promise<Drawing> {
  // An id of its own for every drawing: the same diagram can be on screen twice.
  const id = `diagrams-${++drawn}`;
  const config = { ...SAFE, theme: 'base', themeVariables, flowchart: { minNodeWidth: 0 } } as InitializeConfig;
  if (mermaid) {
    try {
      return drawing(mermaid.renderSync(source, { id, config }).svg);
    } catch (e) {
      if ((e as Mistake).code !== 'NOT_LOADED') return mistake(e);
    }
  }
  return drawLater(id, source, config);
}

async function drawLater(id: string, source: string, config: InitializeConfig): Promise<Drawing> {
  try {
    if (!mermaid) {
      mermaid = (await import('mermaid')).createMermaid();
      mermaid.initialize(SAFE);
    }
    return drawing((await mermaid.render(id, source, { config })).svg);
  } catch (e) {
    return mistake(e);
  }
}

function drawing(text: string): Drawing {
  const svg = readSvg(text);
  return svg ? { kind: 'diagram', svg } : { kind: 'empty' };
}

function mistake(e: unknown): Drawing {
  const { code, line } = e as Mistake;
  if (!code || code === 'INTERNAL') console.error('Diagrams: Mermaid failed', e);
  return { kind: 'mistake', code: code ?? 'INTERNAL', line };
}
