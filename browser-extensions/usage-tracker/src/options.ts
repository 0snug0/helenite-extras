// Options page: pick the vault's "Website Usage" folder (or the vault itself) once.
import { saveHandle } from './handle';

const status = document.getElementById('status')!;
const pick = document.getElementById('pick')!;

async function show(): Promise<void> {
  const s = await chrome.runtime.sendMessage({ type: 'status' });
  status.textContent = !s?.folder ? 'No folder chosen yet.' : s.granted ? `Saving to “${s.folder}”.` : `“${s.folder}” needs access again. Choose it again to allow it.`;
}

pick.addEventListener('click', async () => {
  try {
    const handle = await window.showDirectoryPicker!({ mode: 'readwrite' });
    await saveHandle(handle);
    await chrome.runtime.sendMessage({ type: 'flush' });
  } catch {
    // The picker was closed without a choice.
  }
  await show();
});
void show();
