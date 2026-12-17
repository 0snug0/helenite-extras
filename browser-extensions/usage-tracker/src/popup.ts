// Popup: status only. Settings live in Helenite; pause and never-record mirror the plugin's.
const $ = (id: string) => document.getElementById(id)!;
let paused = false;

const hm = (secs: number) => (secs >= 3600 ? `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m` : `${Math.floor(secs / 60)}m`);

async function show(): Promise<void> {
  const s = await chrome.runtime.sendMessage({ type: 'status' });
  paused = !!s?.paused;
  $('where').textContent = !s?.folder ? 'Choose a folder in the options' : s.granted ? `Saving to “${s.folder}”` : 'Allow access to the folder in the options';
  $('dot').className = `dot ${s?.folder && s.saved ? 'ok' : 'wait'}`;
  $('today').textContent = hm(s?.todaySecs ?? 0);
  $('waiting').textContent = String(s?.waiting ?? 0);
  $('pause').setAttribute('aria-label', paused ? 'Resume recording' : 'Pause recording');
  $('pause').title = paused ? 'Resume recording' : 'Pause recording';
  $('pause-icon').innerHTML = paused ? '<path d="M7 5l12 7-12 7z"/>' : '<path d="M9 5v14M15 5v14"/>';
}

$('pause').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'pause', paused: !paused });
  await show();
});
$('options').addEventListener('click', () => chrome.runtime.openOptionsPage());
$('never').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url) await chrome.runtime.sendMessage({ type: 'never', domain: new URL(tab.url).hostname });
  window.close();
});

/** Learn this site: only here, from a click, can the browser be asked for this one site's permission. */
async function showLearn(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = /^https?:/.test(tab?.url ?? '') ? new URL(tab.url).hostname.replace(/^www\./, '') : '';
  if (!host || /(^|\.)reddit\.com$/.test(host) || tab.incognito) return;
  const st = await chrome.runtime.sendMessage({ type: 'learn-state', domain: host });
  $('learn-row').hidden = false;
  $('learn-state').textContent = st?.learning !== null && st?.learning !== undefined ? `Learning ${host}: ${st.learning} of 100` : st?.recording ? `Recording ${host}` : '';
  ($('learn') as HTMLButtonElement).hidden = st?.learning !== null && st?.learning !== undefined;
  $('learn').onclick = async () => {
    const granted = await chrome.permissions.request({ origins: [`*://*.${host}/*`] });
    if (granted) await chrome.runtime.sendMessage({ type: 'learn', domain: host, tabId: tab.id });
    await showLearn();
  };
}
void show();
void showLearn();
