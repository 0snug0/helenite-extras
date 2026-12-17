// Content script for a learned site (registered only for a site the user granted). It asks the background whether the site is
// being learned or recorded, then sends page samples, click labels or item fields. It reads structure and short labels only.
import { clickSample, clickTarget, itemFields, pageSample, urlPattern } from './sampler';

interface Mode {
  mode: 'learning' | 'recording' | 'off';
  keys: string[];
}
let current: Mode = { mode: 'off', keys: [] };
const ask = async (): Promise<Mode> => ((await chrome.runtime.sendMessage({ type: 'learn-mode' }).catch(() => null)) as Mode | null) ?? { mode: 'off', keys: [] };

function onPage(): void {
  if (current.mode === 'learning') {
    const s = pageSample(document, location.href);
    if (s) chrome.runtime.sendMessage({ type: 'sample', sample: s }).catch(() => {});
  } else if (current.mode === 'recording') {
    const fields = itemFields(document, location.href, current.keys);
    if (Object.keys(fields).length) chrome.runtime.sendMessage({ type: 'item', path: urlPattern(location.href), fields }).catch(() => {});
  }
}

document.addEventListener(
  'click',
  (e) => {
    if (current.mode === 'learning') {
      const s = clickSample(e.target, location.href);
      if (s) chrome.runtime.sendMessage({ type: 'sample', sample: s }).catch(() => {});
    } else if (current.mode === 'recording') {
      const t = clickTarget(e.target);
      if (t && current.keys.includes(`click:${t.label}`)) chrome.runtime.sendMessage({ type: 'item', path: urlPattern(location.href), fields: { [`click:${t.label}`]: t.label } }).catch(() => {});
    }
  },
  true,
);

let lastPath = '';
async function check(): Promise<void> {
  const key = location.pathname + location.search;
  if (key === lastPath) return;
  lastPath = key;
  current = await ask();
  // Give single-page apps a moment to set the title and headings.
  window.setTimeout(onPage, 800);
}
void check();
window.setInterval(() => void check(), 1000);
