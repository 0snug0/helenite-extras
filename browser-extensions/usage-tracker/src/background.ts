// Service worker: credits active time to the focused tab, collects posts from the content script, and flushes both to the vault
// folder. State lives in chrome.storage.local, since the worker is stopped and started by the browser.
import { dayOf, normalizeDomain, recordingLevel, type PostEvent, type UsageConfig, parseConfig } from '@helenite/usage-schema';
import { addTime, allowedPost, allowedTime, creditSecs, domainOfUrl, isRepeatOpen, toFileChunks, type Span, type TimeAcc } from './core';
import { loadHandle } from './handle';
import { appendText, readConfig, usageDir, writeConfig, type DirHandle } from './writer';
import { getLearn, modeFor, onItem, onSample, setLearn, startLearning, syncLearning } from './learn-bg';

const MINUTE = 'tick';
interface State {
  span: Span | null;
  acc: TimeAcc;
  posts: PostEvent[];
  config: UsageConfig;
  recent: Record<string, number>;
  /** Active seconds today, for the popup. */
  today: { day: string; secs: number };
  saved: boolean;
}
const EMPTY: State = { span: null, acc: {}, posts: [], config: parseConfig(null), recent: {}, today: { day: '', secs: 0 }, saved: false };

const getState = async (): Promise<State> => ({ ...EMPTY, ...(await chrome.storage.local.get(Object.keys(EMPTY))) });
const setState = (patch: Partial<State>) => chrome.storage.local.set(patch);

/** The domain of the tab the user is looking at right now, or '' when nothing is being used. */
async function activeDomain(config: UsageConfig): Promise<string> {
  const idle = await chrome.idle.queryState(60);
  if (idle !== 'active') return '';
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab || tab.incognito) return '';
  const domain = domainOfUrl(tab.url);
  return domain && recordingLevel(config, domain) !== 'none' ? domain : '';
}

/** Credits the time since the last check to the site that was in use, then starts a span on the one in use now. */
async function settle(): Promise<State> {
  const s = await getState();
  const now = Date.now();
  const secs = creditSecs(s.span, now);
  const day = dayOf(now);
  const acc = s.span && secs ? addTime(s.acc, day, s.span.domain, secs) : s.acc;
  const today = s.today.day === day ? { day, secs: s.today.secs + secs } : { day, secs };
  const domain = await activeDomain(s.config);
  const next = { acc, today, span: domain ? { domain, ts: now } : null };
  await setState(next);
  return { ...s, ...next };
}

/** Writes what is queued into the folder. Without the folder permission it keeps everything and says so in the popup. */
async function flush(): Promise<void> {
  const s = await settle();
  const picked = (await loadHandle()) as DirHandle | null;
  if (!picked) return void (await setState({ saved: false }));
  try {
    if ((await picked.queryPermission?.({ mode: 'readwrite' })) !== 'granted') return void (await setState({ saved: false }));
    const dir = await usageDir(picked);
    const config = await readConfig(dir);
    await setState({ config });
    await syncLearning(dir, config, Date.now());
    const acc = allowedTime(config, s.acc);
    const posts = s.posts.filter((p) => allowedPost(config, p));
    const learned = await getLearn();
    const items = learned.items.filter((i) => recordingLevel(config, i.domain) !== 'none' && learned.profiles[i.domain]);
    for (const [name, text] of toFileChunks(acc, [...posts, ...items], Date.now())) await appendText(dir, name, text);
    await setState({ acc: {}, posts: [], saved: true });
    await setLearn({ items: [] });
  } catch {
    await setState({ saved: false });
  }
}

chrome.runtime.onInstalled.addListener(() => chrome.alarms.create(MINUTE, { periodInMinutes: 0.5 }));
chrome.runtime.onStartup.addListener(() => chrome.alarms.create(MINUTE, { periodInMinutes: 0.5 }));
chrome.alarms.onAlarm.addListener((a: { name: string }) => a.name === MINUTE && void flush());
chrome.tabs.onActivated.addListener(() => void settle());
chrome.tabs.onUpdated.addListener((_id: number, change: { url?: string; status?: string }) => (change.url || change.status === 'complete') && void settle());
chrome.windows?.onFocusChanged.addListener(() => void settle());
chrome.idle.onStateChanged.addListener(() => void settle());

chrome.runtime.onMessage.addListener((msg: any, sender: any, reply: (r: unknown) => void) => {
  void (async () => {
    if (msg?.type === 'post') return void (await onPost(msg, sender));
    if (msg?.type === 'status') {
      const s = await getState();
      const handle = await loadHandle();
      const granted = handle ? (await (handle as DirHandle).queryPermission?.({ mode: 'readwrite' })) === 'granted' : false;
      return reply({ folder: handle ? (handle as DirHandle).name : null, granted, saved: s.saved, waiting: s.posts.length + Object.keys(s.acc).length, todaySecs: s.today.secs, paused: s.config.paused });
    }
    if (msg?.type === 'flush') return reply((await flush(), true));
    if (msg?.type === 'sample' || msg?.type === 'item' || msg?.type === 'learn-mode') return reply(await onLearnMessage(msg, sender));
    if (msg?.type === 'learn') return reply(await beginLearning(msg));
    if (msg?.type === 'learn-state') return reply(await learnState(msg.domain));
    if (msg?.type === 'pause' || msg?.type === 'never') return reply(await editConfig(msg));
  })();
  return true;
});

async function onPost(msg: any, sender: any): Promise<void> {
  if (sender?.tab?.incognito) return;
  const domain = domainOfUrl(sender?.tab?.url);
  const s = await getState();
  if (!domain || !allowedPost(s.config, { domain })) return;
  const now = Date.now();
  if (msg.action === 'open') {
    if (isRepeatOpen(s.recent, msg.post.id, now)) return;
    s.recent[msg.post.id] = now;
  }
  const { id, title, path, sub, author, flair, ptype, linkDomain, nsfw, score, comments } = msg.post;
  const post: PostEvent = { t: 'post', ts: now, day: dayOf(now), domain, path, action: msg.action, id, title, sub, author, flair, ptype, linkDomain: linkDomain ? normalizeDomain(linkDomain) : undefined, nsfw, score, comments };
  await setState({ posts: [...s.posts, post], recent: s.recent });
}

/** Pause and never-record change `_config.json`, the file the plugin also writes. */
async function editConfig(msg: any): Promise<UsageConfig | null> {
  const picked = (await loadHandle()) as DirHandle | null;
  if (!picked) return null;
  const dir = await usageDir(picked);
  const current = await readConfig(dir);
  const next = msg.type === 'pause' ? { ...current, paused: !!msg.paused } : { ...current, neverSites: [...new Set([...current.neverSites, normalizeDomain(msg.domain)].filter(Boolean))] };
  const saved = await writeConfig(dir, next);
  await setState({ config: saved });
  return saved;
}

async function onLearnMessage(msg: any, sender: any): Promise<unknown> {
  if (sender?.tab?.incognito) return null;
  const domain = domainOfUrl(sender?.tab?.url);
  if (!domain) return null;
  const s = await getState();
  if (msg.type === 'learn-mode') return modeFor(await getLearn(), s.config, domain);
  if (s.config.paused) return null;
  if (msg.type === 'sample') await onSample(domain, msg.sample);
  else await onItem(domain, msg.path, msg.fields, Date.now());
  return null;
}

/** The popup asked for this site's permission and it was granted: put the site on the learn list and start sampling it. */
async function beginLearning(msg: any): Promise<boolean> {
  const domain = normalizeDomain(String(msg.domain ?? ''));
  if (!domain || !(await chrome.permissions.contains({ origins: [`*://*.${domain}/*`] }))) return false;
  const picked = (await loadHandle()) as DirHandle | null;
  if (!picked) return false;
  const dir = await usageDir(picked);
  const current = await readConfig(dir);
  const saved = await writeConfig(dir, { ...current, learnSites: [...new Set([...current.learnSites, domain])], learnStop: current.learnStop.filter((d) => d !== domain) });
  await setState({ config: saved });
  await startLearning(domain, Date.now());
  if (typeof msg.tabId === 'number') await chrome.scripting.executeScript({ target: { tabId: msg.tabId }, files: ['learn-content.js'] }).catch(() => {});
  return true;
}

/** For the popup: whether this site is being learned, has a profile, or neither. */
async function learnState(domain: string): Promise<{ learning: number | null; recording: boolean }> {
  const s = await getLearn();
  return { learning: s.learn[domain] ? s.learn[domain].samples.length : null, recording: !!s.profiles[domain]?.length };
}
