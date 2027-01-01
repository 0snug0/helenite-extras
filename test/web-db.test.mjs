// `api.db` online (create-helenite's web-shim/db.js): two browsers on one app, and everything that can stop them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webApi } from '../packages/create-helenite/templates/web/src/web/web.js';
import { online, skip, stripOf } from './web-page.mjs';

const SQL = [
  'create table books (id text primary key not null, title text not null, updated_at text not null); create table ratings (id text primary key not null, book_id text not null references books (id) on delete cascade, updated_at text not null); create table notes (id text primary key not null, rating_id text not null references ratings (id) on delete cascade, updated_at text not null)',
];
const ADD = 'insert into books (id, title, updated_at) values (?, ?, ?)';
const TITLES = 'select title from books order by title';
const OFFLINE = 'No connection. You can look, but nothing you change is saved.';

const settle = async () => { for (let i = 0; i < 60; i++) await new Promise((r) => setImmediate(r)); };
/** Time is the test's own from here on. */
function clock(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 11, 30, 9) });
  return async (ms) => {
    await settle();
    for (; ms > 0; ms -= 500) { t.mock.timers.tick(Math.min(ms, 500)); await settle(); }
  };
}
/** How a call ended, or `waiting`. */
function outcome(promise) {
  const o = { state: 'waiting' };
  promise.then((value) => Object.assign(o, { state: 'ok', value }), (e) => Object.assign(o, { state: 'failed', code: e.code, message: e.message }));
  return o;
}
const add = (b, title) => b.api.db.run(ADD, [title, title, b.api.db.now()]);
const strip = (b) => stripOf(b.document);
async function open(site, o = {}) {
  const b = await site.browser(o);
  b.changes = [];
  return b;
}

test('the same calls and answers as on the Mac', { skip }, async () => {
  const site = await online(SQL);
  const { api: { db } } = await site.browser();
  assert.deepEqual(await db.run(ADD, ['a', "It's; -- \"Dune\"", db.now()]), { changes: 1 });
  assert.deepEqual(await db.query('select title from books where id = ?', ['a']), [{ title: "It's; -- \"Dune\"" }]);
  assert.deepEqual(await db.query('with b as (select id from books) select count(*) as n from b;'), [{ n: 1 }]);
  assert.deepEqual(await db.batch([[ADD, ['b', 'Emma', db.now()]], [TITLES]]), [{ changes: 1 }, [{ title: 'Emma' }, { title: "It's; -- \"Dune\"" }]]);
  assert.deepEqual(await db.batch([[TITLES], ['select count(*) as n from books']]), [[{ title: 'Emma' }, { title: "It's; -- \"Dune\"" }], [{ n: 2 }]]);
  await assert.rejects(db.batch([[ADD, ['c', 'x', db.now()]], [ADD, ['a', 'x', db.now()]]]), { code: 'constraint' });
  assert.deepEqual(await db.query('select count(*) as n from books'), [{ n: 2 }], 'all or none');
  assert.match(db.id(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(db.now(), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
});

test('what the relay would take, or change without a word, is refused before it is sent', { skip }, async () => {
  const site = await online(SQL);
  const b = await site.browser();
  const { db } = b.api;
  await assert.rejects(db.query('delete from books'), { code: 'bad-request', message: 'api.db.query only reads: use api.db.run to change rows' });
  await assert.rejects(db.query('with b as (select 1 as id) delete from books'), { code: 'bad-request' });
  await assert.rejects(db.run("/* insert */ select 'delete' as x"), { code: 'bad-request', message: /only changes rows/ });
  await assert.rejects(db.batch([['drop table books']]), { code: 'bad-request', message: /in a migration/ });
  for (const v of [NaN, Infinity, undefined, new Date(), {}, 1n]) await assert.rejects(db.run(ADD, ['a', v, 'x']), { code: 'bad-request', message: 'value 2 must be text, a finite number, true, false or null' });
  await assert.rejects(db.run(ADD, [, 'a', 'x']), { code: 'bad-request' });
  for (const list of [undefined, ['select 1 as x'], {}]) await assert.rejects(db.batch(list), { code: 'bad-request' });
  await assert.rejects(db.query(7), { code: 'bad-request' });
  await assert.rejects(db.query(TITLES, 'x'), { code: 'bad-request' });
  assert.deepEqual(b.calls(), []);
});

test("what one browser changes shows in the other within 15 seconds, a cascade too, and one's own change once", { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  const a = await open(site), b = await open(site);
  for (const x of [a, b]) x.api.db.onChange((c) => x.changes.push(c.tables));
  await pass(0);
  // A change names the tables it may reach through a reference as well: an insert too.
  const all = ['books', 'notes', 'ratings'];
  const heard = () => [a, b].map((x) => x.changes.splice(0).map((tables) => tables.toSorted()));
  heard();

  await add(a, 'Dune');
  assert.deepEqual(heard(), [[all], []]);
  await pass(15_000);
  assert.deepEqual(heard(), [[], [all]]);
  await a.api.db.run('insert into ratings (id, book_id, updated_at) values (?, ?, ?)', ['r', 'Dune', 'x']);
  await a.api.db.run('insert into notes (id, rating_id, updated_at) values (?, ?, ?)', ['n', 'r', 'x']);
  await pass(15_000);
  heard();

  await a.api.db.run('delete from books');
  await pass(15_000);
  assert.deepEqual(heard(), [[all], [all]]);
  await pass(60_000);
  assert.deepEqual(heard(), [[], []]);
});

test('it looks only while someone listens and the page is in front, and at once when it comes back', { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  const a = await open(site), b = await open(site);
  await b.api.db.query(TITLES);
  const looks = () => b.calls().filter((m) => m === 'db.state').length;
  assert.equal(looks(), 1);
  await pass(60_000);
  assert.equal(looks(), 1, 'nobody listens');
  const off = b.api.db.onChange((c) => b.changes.push(c.tables));
  await pass(30_000);
  assert.equal(looks(), 3);
  b.document.visibilityState = 'hidden';
  b.fire('visibilitychange');
  await add(a, 'Dune');
  await pass(60_000);
  assert.equal(looks(), 3, 'behind another tab');
  b.document.visibilityState = 'visible';
  b.fire('visibilitychange');
  await pass(0);
  assert.deepEqual(b.changes.map((l) => l[0]), ['books']);
  off();
  await pass(60_000);
  assert.equal(looks(), 4);
});

test('no connection: the strip, a refusal without a message, and back by itself', { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  const b = await open(site);
  assert.deepEqual(await b.api.db.query(TITLES), []);
  assert.equal(strip(b), null);
  b.net = 'offline';
  b.fire('offline');
  assert.equal(strip(b).text, OFFLINE);
  assert.equal(strip(b).button, 'Try again');
  const before = b.sent.length;
  await assert.rejects(add(b, 'Dune'), { code: 'unavailable', message: 'No connection. Nothing was saved.' });
  assert.equal(b.sent.length, before);
  await assert.rejects(b.api.db.query(TITLES), { code: 'unavailable', message: 'No connection.' });

  await strip(b).press();
  assert.equal(strip(b).text, OFFLINE);
  b.net = 'up';
  b.api.db.onChange((c) => b.changes.push(c.tables));
  await pass(15_000);
  assert.equal(strip(b), null);
  assert.deepEqual(b.changes, [null], 'everything may be different');
  await add(b, 'Emma');
  assert.deepEqual(await b.api.db.query(TITLES), [{ title: 'Emma' }], 'nothing was kept to be saved later');

  b.net = 'offline';
  await assert.rejects(b.api.db.query(TITLES), { code: 'unavailable' });
  assert.equal(strip(b).text, OFFLINE);
  b.net = 'up';
  await strip(b).press();
  assert.equal(strip(b), null);
  b.fire('offline');
  b.fire('online');
  await pass(0);
  assert.equal(strip(b), null);
});

test('opened without a connection: the strip and an error, no endless wait', { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  for (const net of ['offline', 'lost', 'silent']) {
    const b = await open(site);
    b.net = net;
    const got = outcome(b.api.db.query(TITLES));
    await pass(10_000);
    assert.deepEqual(got, { state: 'failed', code: 'unavailable', message: 'No connection.' }, net);
    assert.equal(strip(b).text, OFFLINE);
  }
});

test('after a pause a save first checks the connection, for 3 seconds at most', { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  const b = await open(site);
  await add(b, 'Dune');
  const from = b.calls().length;
  await add(b, 'Emma');
  assert.deepEqual(b.calls().slice(from), ['db.batch'], 'no check while it is fresh');
  await pass(60_000);
  await add(b, 'Kim');
  assert.deepEqual(b.calls().slice(from + 1), ['db.state', 'db.batch']);

  await pass(60_000);
  b.net = 'silent';
  const got = outcome(add(b, 'Lost'));
  await pass(2_500);
  assert.equal(got.state, 'waiting');
  await pass(500);
  assert.deepEqual(got, { state: 'failed', code: 'unavailable', message: 'No connection. Nothing was saved.' });
  assert.equal(strip(b).text, OFFLINE);
  b.net = 'up';
  await pass(20_000);
  assert.equal(strip(b), null);
  assert.deepEqual((await b.api.db.query(TITLES)).map((r) => r.title), ['Dune', 'Emma', 'Kim']);
});

test('an answer that is lost: a save may have happened, a read took too long', { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  const b = await open(site);
  b.api.db.onChange((c) => b.changes.push(c.tables));
  await add(b, 'Dune');
  b.changes = [];
  const unsure = { state: 'failed', code: 'unavailable', message: 'The connection was lost. This may have been saved or not: look before you try again.' };
  const during = async (net, then, call) => {
    b.once = [net];
    b.net = then;
    const got = outcome(call());
    await pass(6_000);
    return got;
  };
  assert.deepEqual(await during('kept', 'up', () => add(b, 'Emma')), unsure);
  assert.equal(strip(b), null, 'the database is there');
  assert.deepEqual(b.changes.map((l) => l[0]), ['books'], 'what did happen is told');
  assert.deepEqual(await during('lost', 'up', () => b.api.db.query(TITLES)), { state: 'failed', code: 'timeout', message: 'No answer after 10 seconds: ask for less at once.' });
  assert.deepEqual(await during('lost', 'lost', () => add(b, 'Kim')), unsure);
  assert.equal(strip(b).text, OFFLINE);
});

test('signed out, removed and moved away: the strip says so, and nothing is sent', { skip }, async (t) => {
  const pass = clock(t);
  const site = await online(SQL);
  const cases = {
    'no-session': ['You are signed out. Sign in to go on.', 'Sign in'],
    'not-invited': ['You cannot open this app any more. Ask its owner to let you in again.', null],
    moved: ["This app's data was moved. Reload to open it where it is now.", 'Reload'],
  };
  for (const [code, [text, button]] of Object.entries(cases)) {
    const b = await open(site);
    await b.api.db.query(TITLES);
    b.net = { code };
    await assert.rejects(b.api.db.query(TITLES), { code: 'unavailable', message: text });
    assert.deepEqual([strip(b).text, strip(b).button], [text, button]);
    const before = b.sent.length;
    await assert.rejects(add(b, 'Dune'), { code: 'unavailable', message: text });
    assert.equal(b.sent.length, before);
    if (button) {
      await strip(b).press();
      assert.deepEqual(b.sent.at(-1), { helenite: 1, type: 'load', path: '?tab=a' });
    }
    b.net = 'up';
    await pass(15_000);
    assert.equal(strip(b), null);
  }
  await site.store.setPhase('closed');
  const b = await open(site);
  await assert.rejects(b.api.db.query(TITLES), { code: 'unavailable', message: cases.moved[0] });
});

test('being moved, full, too many changes and the rest are errors at the change, with no strip', { skip }, async () => {
  const site = await online(SQL);
  const b = await open(site);
  await add(b, 'Dune');
  await site.store.hold('move', Date.now() + 60_000, Date.now());
  await assert.rejects(add(b, 'Emma'), { code: 'busy', message: "This app's data is being moved. You can look now, and change it in a few minutes." });
  assert.equal((await b.api.db.query(TITLES)).length, 1);
  const full = 'The space for data at Helenite is full: 50 MB for all apps of this account together. Reading, deleting and exporting still work.';
  const codes = { 'over-limit': 'over-limit', busy: 'busy', loading: 'busy', 'too-large': 'too-large', 'not-portable': 'not-portable', timeout: 'timeout', 'no-database': 'unavailable', browser: 'failed', 'not-allowed': 'failed', failed: 'failed', odd: 'failed' };
  for (const [from, code] of Object.entries(codes)) {
    b.net = { code: from, message: full };
    await assert.rejects(add(b, 'Emma'), (e) => e.code === code && (from === 'loading' || e.message === full), from);
    assert.equal(strip(b), null, from);
  }
});

test('without a Helenite page around it there is no database and nobody', async () => {
  const { db, visitor } = webApi({ win: { document: {}, location: { pathname: '/', search: '' } }, config: { id: 'x', pages: [] } });
  for (const call of [() => db.query(TITLES), () => db.run(ADD), () => db.batch([])]) await assert.rejects(call, { code: 'unavailable' });
  db.onChange(() => {})();
  assert.match(db.id(), /^[0-9a-f-]{36}$/);
  assert.deepEqual(await visitor(), { email: null, owner: false });
});

test('visitor() says who has it open, and always answers', { skip }, async () => {
  const site = await online(SQL);
  for (const [who, answer] of [
    [{ email: 'eric@example.com', owner: true }, { email: 'eric@example.com', owner: true }],
    [{ email: null, owner: false }, { email: null, owner: false }],
    [null, { email: null, owner: false }],
    [{ email: 'ann@example.com', owner: false, role: 'respond' }, { email: 'ann@example.com', owner: false, role: 'respond' }],
  ]) assert.deepEqual(await (await site.browser({ who })).api.visitor(), answer);
});

test('request() asks the computer behind an app with roles: sent again under its own id when no answer came', { skip }, async (t) => {
  clock(t); // the next look is never due
  const site = await online(SQL);
  const b = await open(site);
  b.api.db.onChange((c) => b.changes.push(c.tables));
  await settle();
  const r = { id: 'request-1', kind: 'comment', ticket: 'Q-1', data: { text: 'hi' } };
  await b.api.db.request(r);
  assert.deepEqual([b.asked.splice(0), b.changes.splice(0)], [[r], [['requests']]]);
  b.once = ['kept'];
  await b.api.db.request(r);
  assert.deepEqual(b.asked.splice(0), [r, r]);
  b.once = [{ code: 'not-allowed', message: 'Your role here does not allow this.' }];
  await assert.rejects(b.api.db.request(r), { code: 'failed', message: 'Your role here does not allow this.' });
  assert.equal(strip(b), null);
  b.net = 'offline';
  await assert.rejects(b.api.db.request(r), { code: 'unavailable', message: 'No connection. Nothing was saved.' });
  assert.equal(strip(b).text, OFFLINE);
});
