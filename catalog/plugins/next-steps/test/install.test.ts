import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { readData, setTick } from '../src/data';
import { listingOpener, standingOf, type Standing } from '../src/installed';
import { NOT_RELEASED, asksToInstall, whichPlugin } from '../src/match';
import { offersFor } from '../src/offers';
import { HOUR, Published, pluginsOf } from '../src/published';
import type { Step } from '../src/steps';

const plugins = ['Changes', 'Note history', 'Ticket links', 'File menu', 'Linked from', 'Fold headings', 'Feedback inbox', 'Search', 'Tell me when done', 'Code', 'Code colours', 'Deploy']
  .map((name) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name }));

describe('whichPlugin', () => {
  it.each([
    ['Install **Ticket links** under Community plugins and turn it on, once it reaches the published catalog.', 'ticket-links'],
    ['To try it, install "File menu" from Community plugins once it is in a release, and switch it on.', 'file-menu'],
    ['Install Linked from from the plugin browser once it is published, then run "Linked from: Show".', 'linked-from'],
    ['If you want to try it, turn on Fold headings from the Community Hub once a helenite-extras release includes it.', 'fold-headings'],
    ['Once the next helenite-extras release is out, install Note history from the plugin browser and turn it on; it keeps changes from then on.', 'note-history'],
    ['Install or update Feedback inbox from the plugin browser once it shows in the catalog, then turn it on.', 'feedback-inbox'],
    ['Optional: after the next release, install "Tell me when done" from the plugin browser.', 'tell-me-when-done'],
    ['Turn on Code colours from the Community Hub.', 'code-colours'],
  ])('%s', (text, id) => expect(whichPlugin(text, plugins)).toBe(id));

  it('takes no ordinary word for a name', () => {
    for (const text of ['Open Recipes and click Allow.', 'Add a book, then check the changes from then on.', 'Once the Search plugin is updated, turn on its sessions icon.', 'Install search from the list.', 'Install Searching.']) {
      expect(whichPlugin(text, plugins)).toBeNull();
    }
  });

  it('says not released only for an install after a release that mentions no published plugin', () => {
    expect(whichPlugin('Once the next release is out, install Reading list and turn it on.', plugins)).toBe(NOT_RELEASED);
    expect(whichPlugin('Once the next release is out, install Wrangler; Deploy then finds it.', plugins)).toBeNull();
    expect(whichPlugin('Install Reading list.', plugins)).toBeNull();
    expect(asksToInstall('Turn on the setting.')).toBe(true);
    expect(asksToInstall('Reload the reinstalled app.')).toBe(false);
  });
});

describe('offers', () => {
  const step: Step = { key: 'A-1@x', id: 'A-1', title: 't', text: 'Install Search.', closedAt: 1000 };
  const offers = (standing: Standing, data = readData(null, 0), canOpen = true) => offersFor([step], data, plugins, () => standing, canOpen);

  it('offers Install only for a plugin that is not there, and only where it can open', () => {
    expect(offers({ installed: false, on: false }).byKey[step.key]).toEqual({ install: { id: 'search', name: 'Search' } });
    expect(offers({ installed: false, on: false }, undefined, false).byKey).toEqual({});
    expect(offers({ installed: true, on: false }).byKey[step.key]?.line).toMatch(/Installed, but off/);
  });

  it('ticks a step installed after it closed, not before, and never one you unticked', () => {
    expect(offers({ installed: true, on: true, installedAt: 2000 }).finished).toEqual([step.key]);
    expect(offers({ installed: true, on: true, installedAt: 500 }).finished).toEqual([]);
    expect(offers({ installed: true, on: true }).finished).toEqual([]);
    expect(offers({ installed: true, on: false, installedAt: 2000 }).finished).toEqual([]);
    const unticked = setTick(setTick(readData(null, 0), step.key, true), step.key, false);
    expect(offers({ installed: true, on: true, installedAt: 2000 }, unticked).finished).toEqual([]);
    expect(setTick(unticked, step.key, true).unticked).toEqual([]);
  });

  it('reads data saved by 0.1.0', () => {
    expect(readData({ since: 5, ticked: ['a'] }, 0)).toEqual({ since: 5, ticked: ['a'], unticked: [] });
  });
});

describe('published', () => {
  const index = { entries: [{ id: 'search', name: 'Search', kind: 'plugin' }, { id: 'x', name: 'X', kind: 'app' }, { id: '../y', name: 'Y', kind: 'plugin' }] };

  it('takes plugins with a plain id', () => {
    expect(pluginsOf(index)).toEqual([{ id: 'search', name: 'Search' }]);
    expect(pluginsOf({})).toBeNull();
  });

  it('reads at most once an hour, and keeps what it has when a read fails', async () => {
    const get = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(index).mockRejectedValue(new Error('offline'));
    const changed = vi.fn();
    const p = new Published(get, changed);
    await p.want(0);
    await p.want(HOUR - 1);
    expect([p.plugins, get.mock.calls.length]).toEqual([null, 1]);
    await p.want(HOUR);
    await p.want(2 * HOUR);
    expect(p.plugins).toHaveLength(1);
    expect(changed).toHaveBeenCalledOnce();
  });
});

describe('installed', () => {
  it('reads the record of the project copy first, then your folder', () => {
    const root = mkdtempSync(join(tmpdir(), 'next-steps-'));
    const record = (dir: string, installedAt: string) => {
      mkdirSync(join(root, dir), { recursive: true });
      writeFileSync(join(root, dir, '.helenite-install.json'), JSON.stringify({ installedAt }));
    };
    const app = { vault: { userRoot: join(root, 'user'), configDir: '.helenite', adapter: { getBasePath: () => join(root, 'project') } }, plugins: { getPlugin: () => null } };
    expect(standingOf(app, 'search')).toEqual({ installed: false, on: false });
    record('user/plugins/search', '2026-01-01T00:00:00Z');
    expect(standingOf(app, 'search')).toEqual({ installed: true, on: false, installedAt: Date.UTC(2026, 0, 1) });
    record('project/.helenite/plugins/search', '2026-02-01T00:00:00Z');
    expect(standingOf(app, 'search').installedAt).toBe(Date.UTC(2026, 1, 1));
    rmSync(root, { recursive: true, force: true });
  });

  it('opens a listing only where Community plugins can', () => {
    expect(listingOpener(() => undefined)).toBeNull();
    expect(listingOpener(() => ({}))).toBeNull();
    const openListing = vi.fn();
    listingOpener(() => ({ openListing }))!('search', {} as Document);
    expect(openListing).toHaveBeenCalledWith('plugin', 'search', {});
  });
});
