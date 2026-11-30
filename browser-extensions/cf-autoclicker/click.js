// Supplemental Cloudflare Turnstile auto-click running inside the challenges.cloudflare.com
// iframe. The main process already attempts a CDP hardware click; this is a fallback that
// runs at the extension layer with retry logic.
const selectors = ['input[type="checkbox"]', '.ctp-checkbox-label', '[id^="cf-chl-widget"]'];
let tries = 0;
const tryClick = () => {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) { el.click(); return; }
  }
  if (++tries < 10) setTimeout(tryClick, 500);
};
setTimeout(tryClick, 1000);
