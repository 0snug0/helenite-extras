// Loads what the widget shows from the shared store, so any number of widgets run `gh` once.
import type { App } from 'obsidian';
import { ghContext } from '../context';
import type { PrState } from '../parse';
import type { Settings } from '../settings';
import { store } from '../store';
import type { WidgetData, WidgetTab } from './draw';
import type { WidgetSize } from './size';

export async function loadWidget(app: App, s: Settings, size: WidgetSize, state: PrState, tab: WidgetTab, force = false): Promise<WidgetData> {
  const ctx = ghContext(app, s);
  const o = { force };
  const branch = await store.currentBranch(ctx, o);
  const [pull, open, pulls, commits] = await Promise.all([
    store.currentPull(ctx, o).catch(() => null),
    store.getPulls(ctx, 'open', s.prLimit, o),
    size === 'small' || state === 'open' ? Promise.resolve(null) : store.getPulls(ctx, state, s.prLimit, o),
    size === 'large' && tab === 'commits' ? store.getCommits(ctx, s.commitLimit, o) : Promise.resolve([]),
  ]);
  return { branch, pull, openCount: open.length, pulls: pulls ?? open, commits };
}
