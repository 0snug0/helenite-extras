// The `github-widget` code block: size and options are lines in the block body.
import { MarkdownRenderChild, type MarkdownPostProcessorContext } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from '../main';
import { openGithub } from '../nav';
import { store } from '../store';
import { drawWidget, type WidgetTab } from './draw';
import { loadWidget } from './load';
import { parseBlock } from './size';

export function renderBlock(plugin: GithubPlugin, source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
  const opts = parseBlock(source, plugin.settings.prState);
  el.addClass('github-widget-block');
  if (opts.errors.length) {
    for (const text of opts.errors) ui.callout(el, { tone: 'warning', text });
    return;
  }
  let tab: WidgetTab = 'pulls';
  let seq = 0;
  const host = el.createDiv();
  const draw = async (force = false): Promise<void> => {
    const my = ++seq;
    try {
      const data = await loadWidget(plugin.app, plugin.settings, opts.size, opts.state, tab, force);
      if (my !== seq) return;
      host.empty();
      drawWidget(host, data, {
        size: opts.size,
        tab,
        state: opts.state,
        open: (s) => void openGithub(plugin.app, s),
        setTab: (t) => {
          tab = t;
          void draw();
        },
      });
    } catch (e) {
      if (my !== seq) return;
      host.empty();
      ui.errorState(host, (e as Error).message, () => void draw(true), { variant: 'pane' });
    }
  };
  void draw();
  // Stops listening when the note redraws or closes.
  const child = new MarkdownRenderChild(el);
  child.register(store.subscribe(() => void draw()));
  ctx.addChild(child);
}
