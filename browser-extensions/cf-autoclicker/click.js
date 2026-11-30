// Automatically clicks the Cloudflare Turnstile "Verify you are human" checkbox.
// Runs inside the challenges.cloudflare.com iframe (requires all_frames: true).
setTimeout(() => {
  const cb = document.querySelector('input[type="checkbox"]');
  if (!cb) return;
  const rect = cb.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  for (const type of ['mouseover', 'mousemove', 'mousedown', 'mouseup', 'click']) {
    cb.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  }
}, 1500);
