// Draws the three pages of the view: overview, one site, and insights. Each takes plain data and a small host.
import { ui, type MenuItemSpec } from 'helenite';
import { matchesSite, type PostAction, type ItemEvent, type PostEvent, type UsageConfig, type UsageEvent } from '@helenite/usage-schema';
import type { LearnInfo } from './learn/info';
import { filterPosts, formatDuration, insights, rangeStart, subsOf, summarizeSites, type ActionFilter, type Filters, type RangeKey } from './aggregate';

export interface PageHost {
  today: string;
  learn: Map<string, LearnInfo>;
  events: UsageEvent[];
  config: UsageConfig;
  filters: Filters;
  setFilters(next: Partial<Filters>): void;
  go(state: { page: 'overview' | 'site' | 'insights' | 'learn' | 'review'; domain?: string }): void;
  relearn(domain: string): void;
  deleteProfile(domain: string): void;
  togglePause(): void;
  openSettings(): void;
  deleteSite(domain: string): void;
  exportReview(domain: string | null): void;
}

const RANGES: { value: RangeKey; text: string }[] = [
  { value: 'today', text: 'Today' },
  { value: '7d', text: '7 days' },
  { value: '30d', text: '30 days' },
];
const INSIGHT_RANGES: { value: RangeKey; text: string }[] = [...RANGES.slice(1), { value: 'quarter', text: 'Quarter' }, { value: 'year', text: 'Year' }, { value: 'all', text: 'All' }];

const ACTION_ICON: Record<PostAction, { icon: string; label: string }> = {
  open: { icon: 'arrow-up-right', label: 'Opened' },
  upvote: { icon: 'arrow-big-up', label: 'Upvoted' },
  downvote: { icon: 'arrow-big-down', label: 'Downvoted' },
  unvote: { icon: 'undo-2', label: 'Removed their vote' },
  save: { icon: 'bookmark', label: 'Saved' },
  unsave: { icon: 'bookmark-x', label: 'Removed from saved' },
  comment: { icon: 'message-square', label: 'Commented' },
  share: { icon: 'share-2', label: 'Shared' },
  hide: { icon: 'eye-off', label: 'Hid' },
};

const ACTION_FILTERS: { value: ActionFilter; text: string }[] = [
  { value: 'all', text: 'All actions' },
  { value: 'open', text: 'Opened' },
  { value: 'liked', text: 'Liked' },
  { value: 'disliked', text: 'Disliked' },
  { value: 'saved', text: 'Saved' },
];

const clock = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dayLabel = (day: string, today: string) => (day === today ? 'Today' : day);

/** A title row: the name on the left, icon buttons on the right. */
export function header(el: HTMLElement, title: string, buttons: { icon: string; label: string; onClick: () => void }[], badge?: string, menu?: () => MenuItemSpec[]): void {
  const row = el.createDiv({ cls: 'website-usage-header' });
  const name = row.createDiv({ cls: 'website-usage-title' });
  name.createSpan({ text: title });
  if (badge) ui.badge(name, badge, 'accent');
  const actions = row.createDiv({ cls: 'website-usage-actions' });
  for (const b of buttons) ui.button(actions, { icon: b.icon, label: b.label, variant: 'icon', onClick: b.onClick });
  if (menu) ui.moreButton(actions, menu, 'More actions');
}

export function drawOverview(el: HTMLElement, h: PageHost, hasData: boolean): void {
  header(el, 'Website usage', [
    { icon: 'bar-chart-3', label: 'Insights', onClick: () => h.go({ page: 'insights' }) },
    { icon: h.config.paused ? 'play' : 'pause', label: h.config.paused ? 'Resume recording' : 'Pause recording', onClick: h.togglePause },
    { icon: 'settings', label: 'Settings', onClick: h.openSettings },
  ]);
  if (!hasData) {
    const empty = el.createDiv({ cls: 'website-usage-empty' });
    ui.emptyState(empty, 'No usage recorded yet.');
    empty.createDiv({ cls: 'website-usage-steps', text: '1. Install the Helenite usage extension. 2. In its options, pick this project\'s “Website Usage” folder.' });
    ui.button(empty, { text: 'Open the extension steps', variant: 'primary', onClick: h.openSettings });
    return;
  }
  if (h.config.paused) ui.callout(el, { tone: 'warning', text: 'Recording is paused. Nothing new is saved until you resume.' });
  ui.segmented<RangeKey>(el, { ariaLabel: 'Range', value: h.filters.range, options: RANGES, onChange: (range) => h.setFilters({ range }) });
  const sites = summarizeSites(h.events, h.filters.range, h.today);
  const secs = sites.reduce((n, s) => n + s.activeSecs, 0);
  const posts = new Set(filterPosts(h.events, null, { ...h.filters, sub: '', action: 'all' }, h.today).map((e) => e.id)).size;
  ui.statTiles(el, [
    { value: formatDuration(secs), label: 'Active' },
    { value: String(sites.length), label: 'Sites' },
    { value: String(posts), label: 'Reddit posts' },
  ]);
  learnGroup(el, h);
  const group = ui.listGroup(el, { title: 'Sites', count: sites.length });
  if (!sites.length) ui.emptyState(group.body, 'No sites in this range.', { variant: 'inline' });
  for (const s of sites) {
    ui.listRow(group.body, {
      title: s.domain,
      sub: `${s.daysUsed} ${s.daysUsed === 1 ? 'day' : 'days'}${s.posts ? ` · ${s.posts} posts` : ''}`,
      tag: s.daily ? 'Daily' : undefined,
      meta: formatDuration(s.activeSecs),
      onClick: () => h.go({ page: 'site', domain: s.domain }),
    });
  }
}

/** Sites being learned or waiting for review, above the list of sites. */
function learnGroup(el: HTMLElement, h: PageHost): void {
  const rows = [...h.learn.entries()].filter(([, i]) => i.phase !== 'active');
  if (!rows.length) return;
  const group = ui.listGroup(el, { title: 'Learning', count: rows.length });
  for (const [domain, i] of rows) {
    const learning = i.phase === 'learning';
    ui.listRow(group.body, {
      title: domain,
      sub: learning ? `${i.progress?.count ?? 0} of 100 samples` : 'Ready to review',
      status: { text: learning ? 'Learning' : 'Review', tone: 'accent' },
      chevron: true,
      onClick: () => h.go({ page: learning ? 'learn' : 'review', domain }),
    });
  }
}

function filterChips(el: HTMLElement, h: PageHost, domain: string | null): void {
  const row = el.createDiv({ cls: 'website-usage-filters' });
  ui.dropdown(row, {
    value: h.filters.action,
    options: ACTION_FILTERS,
    onChange: (v: string) => h.setFilters({ action: v as ActionFilter }),
  });
  const subs = subsOf(h.events, domain).slice(0, 40);
  if (subs.length) {
    ui.dropdown(row, {
      value: h.filters.sub,
      options: [{ value: '', text: 'All subreddits' }, ...subs.map((s) => ({ value: s, text: `r/${s}` }))],
      onChange: (v: string) => h.setFilters({ sub: v }),
    });
  }
}

function postRow(group: HTMLElement, e: PostEvent): void {
  const a = ACTION_ICON[e.action];
  const bits = [e.sub && `r/${e.sub}`, e.author && `u/${e.author}`, e.ptype && e.ptype !== 'other' && e.ptype, e.linkDomain && `link ${e.linkDomain}`, e.score !== undefined && `${e.score} pts`, clock(e.ts)].filter(Boolean);
  ui.listRow(group, { title: e.title, sub: bits.join(' · '), icon: a.icon, iconLabel: a.label });
}

/** Pages and clicks recorded on a learned site: the title line, then the other enabled fields' values. */
function drawItems(el: HTMLElement, events: UsageEvent[]): void {
  const items = events.filter((e): e is ItemEvent => e.t === 'item').sort((a, b) => b.ts - a.ts).slice(0, 100);
  if (!items.length) return;
  const group = ui.listGroup(el, { title: 'Pages', count: items.length });
  for (const e of items) {
    const title = e.fields.title ?? e.fields.h1 ?? Object.values(e.fields)[0] ?? e.path;
    const rest = Object.entries(e.fields).filter(([, v]) => v !== title).map(([, v]) => v);
    ui.listRow(group.body, { title, sub: [...rest, clock(e.ts)].join(' · ') });
  }
}

export function drawSite(el: HTMLElement, h: PageHost, domain: string): void {
  const days = new Set(h.events.filter((e) => matchesSite(e.domain, domain)).map((e) => e.day));
  const daily = summarizeSites(h.events, h.filters.range, h.today).find((s) => s.domain === domain)?.daily;
  const learned = h.learn.get(domain)?.phase === 'active';
  if (learned) {
    header(el, domain, [{ icon: 'refresh-cw', label: 'Relearn this site', onClick: () => h.relearn(domain) }], 'Learned', () => [
      { title: 'Delete profile', icon: 'trash', onClick: () => h.deleteProfile(domain) },
      { title: `Delete ${domain} data`, icon: 'trash-2', danger: true, onClick: () => h.deleteSite(domain) },
    ]);
  } else header(el, domain, [{ icon: 'trash-2', label: `Delete ${domain} data`, onClick: () => h.deleteSite(domain) }], daily ? 'Daily' : undefined);
  ui.segmented<RangeKey>(el, { ariaLabel: 'Range', value: h.filters.range, options: RANGES, onChange: (range) => h.setFilters({ range }) });
  const from = rangeStart(h.filters.range, h.today);
  const mine = h.events.filter((e) => matchesSite(e.domain, domain) && e.day >= from && e.day <= h.today);
  const secs = mine.reduce((n, e) => n + (e.t === 'time' ? e.secs : 0), 0);
  const posts = filterPosts(h.events, domain, { ...h.filters, sub: '', action: 'all' }, h.today);
  if (!posts.length) {
    ui.statTiles(el, [{ value: formatDuration(secs), label: 'Active' }, { value: String(new Set(mine.map((e) => e.day)).size), label: 'Days' }]);
    const group = ui.listGroup(el, { title: 'Days', count: new Set(mine.map((e) => e.day)).size });
    const perDay = new Map<string, number>();
    for (const e of mine) if (e.t === 'time') perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.secs);
    if (!perDay.size) ui.emptyState(group.body, days.size ? 'Nothing in this range.' : 'No time recorded.', { variant: 'inline' });
    for (const [day, s] of [...perDay.entries()].sort((a, b) => b[0].localeCompare(a[0]))) ui.listRow(group.body, { title: dayLabel(day, h.today), meta: formatDuration(s) });
    drawItems(el, mine);
    return;
  }
  filterChips(el, h, domain);
  const i = insights(h.events, domain, { ...h.filters, sub: '', action: 'all' }, h.today);
  ui.statTiles(el, [
    { value: String(i.opened), label: 'Opened' },
    { value: String(i.liked + i.disliked), label: 'Votes' },
    { value: formatDuration(secs), label: 'Active' },
  ]);
  const shown = filterPosts(h.events, domain, h.filters, h.today);
  if (!shown.length) return void ui.emptyState(el, 'No posts match these filters.', { variant: 'inline' });
  const byDay = new Map<string, PostEvent[]>();
  for (const e of shown) (byDay.get(e.day) ?? byDay.set(e.day, []).get(e.day)!).push(e);
  for (const [day, rows] of [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
    const group = ui.listGroup(el, { title: dayLabel(day, h.today), count: rows.length });
    for (const e of rows) postRow(group.body, e);
  }
}

export function drawInsights(el: HTMLElement, h: PageHost): void {
  header(el, 'Reddit insights', [{ icon: 'download', label: 'Export year in review', onClick: () => h.exportReview('reddit.com') }]);
  ui.segmented<RangeKey>(el, { ariaLabel: 'Range', value: h.filters.range, options: INSIGHT_RANGES, onChange: (range) => h.setFilters({ range }) });
  const f = { ...h.filters, sub: '', action: 'all' as const };
  const i = insights(h.events, 'reddit.com', f, h.today);
  if (!i.opened && !i.liked && !i.disliked) return void ui.emptyState(el, 'No Reddit posts in this range.');
  ui.statTiles(el, [
    { value: i.opened.toLocaleString(), label: 'Opened' },
    { value: i.liked.toLocaleString(), label: 'Liked' },
    { value: i.disliked.toLocaleString(), label: 'Disliked' },
  ]);
  const month = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleString([], { month: 'short', year: '2-digit' });
  el.createEl('h4', { text: 'Liked per month' });
  ui.barChart(el, { label: 'Liked per month', buckets: i.likedPerMonth.map(([m, n]) => ({ key: m, value: n, title: `${month(m)}: ${n}` })) });
  const ranked = (title: string, rows: [string, number][], prefix: string) => {
    if (!rows.length) return;
    el.createEl('h4', { text: title });
    const max = rows[0][1] || 1;
    for (const [name, n] of rows) ui.meter(el, { layout: 'inline', label: `${prefix}${name}`, value: (n / max) * 100, text: String(n), tone: 'accent' });
  };
  ranked('Top subreddits', i.topSubs, 'r/');
  ranked('Top link domains', i.topDomains, '');
}
