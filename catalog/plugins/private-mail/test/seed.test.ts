import { expect, it } from 'vitest';
import { Fetcher } from '../src/sync/fetcher';
import { folder, project } from './helpers';
import { SAMPLES, toMail } from './seed-plugin/src/mails';
import { sampleRelay } from './seed-plugin/src/relay';
import { fillTables } from './seed-plugin/src/tables';

it('the sample mail goes through the real fetching, once', async () => {
  const relay = sampleRelay(SAMPLES.map((s) => toMail(s)), 'you@gmail.com');
  const box = project(folder(), 'p', relay);
  box.claim();
  for (let i = 0; i < 2; i++) {
    await new Fetcher(box).run();
    fillTables(box.store!);
  }
  const all = box.store!.list();
  expect(all).toHaveLength(SAMPLES.length);
  expect(all.some((m) => m.unreadable || !m.text || m.from.length !== 1)).toBe(false);
  expect(all.filter((m) => m.list)).toHaveLength(5);
  expect(box.store!.get('sample-bandcamp')).toMatchObject({ subject: 'Your receipt', text: 'Thank you for your purchase.\n\nField Recordings, Vol. 2: $9.00' });
  expect(box.store!.get('sample-library')?.pinned).toBe(true);
  expect((await relay.info()).waiting).toBe(0);
  box.close();
});
