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
void show();
