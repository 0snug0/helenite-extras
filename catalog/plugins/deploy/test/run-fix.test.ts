// What a failed command on a ticket is offered, against the stand-ins for Wrangler and Firebase's tool.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Online } from '../src/providers/types';
import { runFix, type FixHost } from '../src/run-fix';
import { request as anyRequest, set, t, write } from './cloudflare-stage';

const SAYS = 'The Worker has no database for the tables yet. In Helenite, open Deploy and press Update on Media, then run this command again. Nothing was changed.';
const open = vi.fn(async () => {});
const host = (): FixHost => ({ deploys: t.deploys, update: async (o, heard) => void (await t.deploys.update(o, heard)), open });
const ask = (output = SAYS) => runFix(output, host());
const request = () => anyRequest({ source: t.deploys.sources().find((s) => s.name === 'Media')!, people: null });
const put = (): Promise<Online> => t.deploys.put(request());

beforeEach(() => {
  open.mockClear();
  t.tokens = null;
  write('Apps/Media/wrangler.jsonc', JSON.stringify({ name: 'media-sync', main: 'index.js', compatibility_date: '2026-12-01', workers_dev: true, preview_urls: false }));
  write('Apps/Media/app.md', '---\nhelenite-app: 1\nid: media\nname: Media\n---\n');
  write('Apps/Media/index.js', 'export default {}');
});

describe('which output is answered', () => {
  it.each([
    ['nothing of Deploy', 'Press Update on Media.'],
    ['Deploy, but not what to do there', 'Deploy knows Media.'],
    ['Deploy, but no app', 'Open Deploy and press Update, then run this again.'],
    ['a name inside another word', 'Open Deploy and press Update on Multimedia, Mediabox or Media-Server.'],
    ['another tool that deploys', 'wrangler deploy failed: update Media'],
    ['the plugin itself to be updated', 'Deploy 0.5.0 or later is needed for Media. Update the Deploy plugin, then run this command again.'],
  ])('not %s', (_what, output) => expect(ask(output)).toBeNull());

  it('says Put online too, and a name with a sign after it', () => {
    expect(ask('Put online Media’s Worker in Deploy first.')).toMatchObject({ id: 'put:Apps/Media' });
  });

  it('takes the longest name, also of one with signs in it', () => {
    write('Apps/Server/app.md', '---\nhelenite-app: 1\nid: server\nname: Media Server (home)\n---\n');
    write('Apps/Server/view.js', '');
    expect(ask(SAYS.replace('Media', 'Media Server (home)'))).toMatchObject({ id: 'put:Apps/Server' });
    expect(ask()).toMatchObject({ id: 'put:Apps/Media' });
  });
});

it('opens the form with the app picked when it is not in the list', async () => {
  const fix = ask()!;
  expect(fix).toMatchObject({ text: 'Media is not in Deploy yet. Put it online there first.', action: { label: 'Open Deploy', leaves: true } });
  await fix.action!.run(() => {});
  expect(open).toHaveBeenCalledWith({ screen: 'new', folder: 'Apps/Media' });
});

it('updates what changed, and says each step', async () => {
  const o = await put();
  write('Apps/Media/index.js', 'export default { new: 1 }');
  const fix = ask()!;
  expect(fix).toMatchObject({ id: `update:${o.id}`, text: 'This command needs Media updated in Deploy first.', action: { label: 'Update Media' }, done: 'Media is updated.' });
  expect(fix.action!.leaves).toBeUndefined();
  const steps: string[] = [];
  await fix.action!.run((s) => steps.push(s));
  expect(steps[0]).toBe('Updating Media: starting…');
  expect(steps).toContain('Updating Media: uploading the Worker…');
  expect(t.deploys.status(o)).toBe('online');
  // The same fix, so the queue does not offer it again.
  expect(ask()).toEqual({ id: fix.id, text: 'Media is up to date in Deploy, last updated just now.' });
});

it('says why an update failed, opens the list then, and offers it again', async () => {
  await put();
  write('Apps/Media/index.js', 'export default { new: 1 }');
  set((s) => (s.failOn = 'deploy'));
  const fix = ask()!;
  await expect(fix.action!.run(() => {})).rejects.toThrow(/^Could not update Media: .*\[code: 10000\]/s);
  expect(fix.failed!.label).toBe('Open Deploy');
  await fix.failed!.run();
  expect(open).toHaveBeenCalledWith({ screen: 'online' });
  expect(t.deploys.status(t.deploys.state.all()[0]!)).toBe('failed');
  expect(ask()).toMatchObject({ id: fix.id, action: { label: 'Update Media' } });
});

it('finishes a first time that failed', async () => {
  set((s) => (s.failOn = 'deploy'));
  await expect(put()).rejects.toThrow();
  expect(t.deploys.status(t.deploys.state.all()[0]!)).toBe('never');
  expect(ask()).toMatchObject({ action: { label: 'Update Media' } });
});

it('does not put one online again that was removed since', async () => {
  const o = await put();
  write('Apps/Media/index.js', 'export default { new: 1 }');
  const fix = ask()!;
  await t.deploys.remove(o);
  await expect(fix.action!.run(() => {})).rejects.toThrow('Could not update Media: It is not in Deploy any more.');
  expect(t.deploys.state.all()).toEqual([]);
});

it('opens the list for a Worker that waits to be taken over', async () => {
  set((s) => Object.assign(s, { workers: { 'media-sync': { config: {}, files: {}, script: 'the old one' } }, failOn: 'deploy' }));
  await expect(put()).rejects.toThrow();
  const fix = ask()!;
  expect(fix).toMatchObject({ text: 'Media is not taken over in Deploy yet. Finish that there first.', action: { label: 'Open Deploy', leaves: true } });
  await fix.action!.run(() => {});
  expect(open).toHaveBeenCalledWith({ screen: 'online' });
});

it('starts nothing while it is being updated or removed', async () => {
  const o = await put();
  write('Apps/Media/index.js', 'export default { new: 1 }');
  const running = t.deploys.update(o);
  expect(ask()).toMatchObject({ text: 'Deploy is working on Media now. Wait until that is done.', action: { label: 'Open Deploy' } });
  await running;
  o.made.removing = 'yes';
  expect(ask()).toMatchObject({ text: 'Media is not fully removed from Deploy. Finish that there first.', action: { label: 'Open Deploy' } });
  t.deploys.busy.set(o.id, 'Deleting the Worker…');
  expect(ask()!.text).toBe('Deploy is removing Media now. Wait until that is done.');
});
