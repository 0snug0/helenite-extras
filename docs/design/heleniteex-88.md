# Demo frame, title card, captions and sound (HELENITEEX-88)

The shared recording work for the new videos, tried on the existing `build` demo. It **adds** only: it builds what you approved in `docs/design/heleniteex-87.md`, and no approved screen changes.

## What you get

A `build` video in light and dark, with sound:

| Time | On screen | Sound |
|---|---|---|
| 0 to 2 s | Title card | Music fades in |
| 2 to about 15 s | The demo in a bordered window, caption bar under it | Key ticks while typing, a soft pop when something appears |
| Last 2.5 s | Animated logo, "Your notes, your apps" | End chime with the glint, music fades out |

The demos on the site and docs look and sound as they do today.

## Screens

Drawn at half video size; the recording doubles them. A video has one size, so the narrow drawings show the same parts in a narrow window.

### Title card

```mockup
title: Title card: build
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage card-screen"><svg height="28" class="mark on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="28" class="mark on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><h1>An app from your notes</h1><p>Describe it, and an agent builds it</p></div>
```

```mockup
title: Title card: narrow
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage card-screen"><svg height="28" class="mark on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="28" class="mark on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><h1>An app from your notes</h1><p>Describe it, and an agent builds it</p></div>
```

### Framed window and caption bar

```mockup
title: Framed window: the last step of build
width: 640
height: 388
<style>
/* The demo player: a small window (a side column and a body) over a foot with the caption and the play/pause button.
   Colours, sizes and spacing are the theme's variables, so it follows light and dark. Its own width decides the
   layout (a container query), so it fits a wide page and a narrow pane alike. */
.product-demo { container-type: inline-size; display: flex; flex-direction: column; margin: 0; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); color: var(--text-normal); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; flex: 1 1 auto; height: var(--product-demo-height, 300px); min-height: 0; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); overflow: hidden; background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - (var(--product-demo-lanes, 3) - 1) * var(--size-4-2)) / var(--product-demo-lanes, 3)); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head-icon { display: inline-flex; flex: none; }
.product-demo-head-icon .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-head-text { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-heading { font-size: var(--font-ui-large); font-weight: var(--font-semibold); }
.product-demo-link { color: var(--text-accent); text-decoration: underline; }
.product-demo-body pre.hel-code-block { white-space: pre-wrap; overflow-wrap: anywhere; }
/* The snippet wraps in a narrow pane, so this demo's window is taller. :where() lets a page set its own height. */
:where(.product-demo[data-demo="theme"]) { --product-demo-height: 344px; }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.product-demo-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); border-top: 1px solid var(--background-modifier-border); padding: var(--size-2-2) var(--size-4-2); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-caption { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

/* Under 480px the side column goes, as in a narrow pane of the app. */
@container (width < 480px) {
	.product-demo-rail { display: none; }
	.product-demo-body { padding: var(--size-4-2); gap: var(--size-4-1); }
}

/* What a step added or changed comes in; the line being typed has a caret. */
.product-demo-in { animation: product-demo-in 320ms ease-out both; }
.product-demo-typing::after { content: ""; display: inline-block; width: 1px; height: 1em; margin-inline-start: 1px; vertical-align: text-bottom; background: currentColor; animation: product-demo-caret 1s steps(1) infinite; }
@keyframes product-demo-in {
	from { opacity: 0; transform: translateY(6px); }
}
@keyframes product-demo-caret {
	50% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
	.product-demo-in, .product-demo-typing::after { animation: none; }
}

.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage"><figure class="product-demo"><div class="product-demo-win"><div class="product-demo-rail"><div class="product-demo-rail-title">Apps</div><div class="product-demo-rail-item">Home</div><div class="product-demo-rail-item">Habits</div><div class="product-demo-rail-item is-active">Reading list</div></div><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status">Reading</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status">Next</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status">Done</span></div></div></div></div></div><figcaption class="product-demo-foot"><span class="product-demo-caption">Open it as a tab, next to your notes</span></figcaption></figure></div>
```

```mockup
title: Framed window: narrow
width: 360
height: 388
<style>
/* The demo player: a small window (a side column and a body) over a foot with the caption and the play/pause button.
   Colours, sizes and spacing are the theme's variables, so it follows light and dark. Its own width decides the
   layout (a container query), so it fits a wide page and a narrow pane alike. */
.product-demo { container-type: inline-size; display: flex; flex-direction: column; margin: 0; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); color: var(--text-normal); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; flex: 1 1 auto; height: var(--product-demo-height, 300px); min-height: 0; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); overflow: hidden; background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - (var(--product-demo-lanes, 3) - 1) * var(--size-4-2)) / var(--product-demo-lanes, 3)); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head-icon { display: inline-flex; flex: none; }
.product-demo-head-icon .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-head-text { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-heading { font-size: var(--font-ui-large); font-weight: var(--font-semibold); }
.product-demo-link { color: var(--text-accent); text-decoration: underline; }
.product-demo-body pre.hel-code-block { white-space: pre-wrap; overflow-wrap: anywhere; }
/* The snippet wraps in a narrow pane, so this demo's window is taller. :where() lets a page set its own height. */
:where(.product-demo[data-demo="theme"]) { --product-demo-height: 344px; }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.product-demo-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); border-top: 1px solid var(--background-modifier-border); padding: var(--size-2-2) var(--size-4-2); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-caption { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

/* Under 480px the side column goes, as in a narrow pane of the app. */
@container (width < 480px) {
	.product-demo-rail { display: none; }
	.product-demo-body { padding: var(--size-4-2); gap: var(--size-4-1); }
}

/* What a step added or changed comes in; the line being typed has a caret. */
.product-demo-in { animation: product-demo-in 320ms ease-out both; }
.product-demo-typing::after { content: ""; display: inline-block; width: 1px; height: 1em; margin-inline-start: 1px; vertical-align: text-bottom; background: currentColor; animation: product-demo-caret 1s steps(1) infinite; }
@keyframes product-demo-in {
	from { opacity: 0; transform: translateY(6px); }
}
@keyframes product-demo-caret {
	50% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
	.product-demo-in, .product-demo-typing::after { animation: none; }
}

.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.stage .product-demo-caption{white-space:normal;text-align:center}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage"><figure class="product-demo"><div class="product-demo-win"><div class="product-demo-rail"><div class="product-demo-rail-title">Apps</div><div class="product-demo-rail-item">Home</div><div class="product-demo-rail-item">Habits</div><div class="product-demo-rail-item is-active">Reading list</div></div><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status">Reading</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status">Next</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status">Done</span></div></div></div></div></div><figcaption class="product-demo-foot"><span class="product-demo-caption">Open it as a tab, next to your notes</span></figcaption></figure></div>
```

### The narrow moment

A step can ask for the window to shrink to 300px: the side column goes and the caption bar stays full width. `build` does not use it; the kids' week video does.

```mockup
title: Narrow moment inside a video frame
width: 640
height: 388
<style>
/* The demo player: a small window (a side column and a body) over a foot with the caption and the play/pause button.
   Colours, sizes and spacing are the theme's variables, so it follows light and dark. Its own width decides the
   layout (a container query), so it fits a wide page and a narrow pane alike. */
.product-demo { container-type: inline-size; display: flex; flex-direction: column; margin: 0; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); color: var(--text-normal); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; flex: 1 1 auto; height: var(--product-demo-height, 300px); min-height: 0; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); overflow: hidden; background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - (var(--product-demo-lanes, 3) - 1) * var(--size-4-2)) / var(--product-demo-lanes, 3)); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head-icon { display: inline-flex; flex: none; }
.product-demo-head-icon .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-head-text { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-heading { font-size: var(--font-ui-large); font-weight: var(--font-semibold); }
.product-demo-link { color: var(--text-accent); text-decoration: underline; }
.product-demo-body pre.hel-code-block { white-space: pre-wrap; overflow-wrap: anywhere; }
/* The snippet wraps in a narrow pane, so this demo's window is taller. :where() lets a page set its own height. */
:where(.product-demo[data-demo="theme"]) { --product-demo-height: 344px; }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.product-demo-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); border-top: 1px solid var(--background-modifier-border); padding: var(--size-2-2) var(--size-4-2); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-caption { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

/* Under 480px the side column goes, as in a narrow pane of the app. */
@container (width < 480px) {
	.product-demo-rail { display: none; }
	.product-demo-body { padding: var(--size-4-2); gap: var(--size-4-1); }
}

/* What a step added or changed comes in; the line being typed has a caret. */
.product-demo-in { animation: product-demo-in 320ms ease-out both; }
.product-demo-typing::after { content: ""; display: inline-block; width: 1px; height: 1em; margin-inline-start: 1px; vertical-align: text-bottom; background: currentColor; animation: product-demo-caret 1s steps(1) infinite; }
@keyframes product-demo-in {
	from { opacity: 0; transform: translateY(6px); }
}
@keyframes product-demo-caret {
	50% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
	.product-demo-in, .product-demo-typing::after { animation: none; }
}

.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage"><figure class="product-demo" data-narrow="true"><div class="product-demo-win"><div class="product-demo-rail"><div class="product-demo-rail-title">Apps</div><div class="product-demo-rail-item">Home</div><div class="product-demo-rail-item">Habits</div><div class="product-demo-rail-item is-active">Reading list</div></div><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status">Reading</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status">Next</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status">Done</span></div></div></div></div></div><figcaption class="product-demo-foot"><span class="product-demo-caption">Open it as a tab, next to your notes</span></figcaption></figure></div>
```

```mockup
title: Narrow moment: narrow pane
width: 360
height: 388
<style>
/* The demo player: a small window (a side column and a body) over a foot with the caption and the play/pause button.
   Colours, sizes and spacing are the theme's variables, so it follows light and dark. Its own width decides the
   layout (a container query), so it fits a wide page and a narrow pane alike. */
.product-demo { container-type: inline-size; display: flex; flex-direction: column; margin: 0; border: 1px solid var(--background-modifier-border); border-radius: var(--radius-l); overflow: hidden; background: var(--background-primary); color: var(--text-normal); font-size: var(--font-ui-medium); text-align: start; }
.product-demo-win { display: flex; flex: 1 1 auto; height: var(--product-demo-height, 300px); min-height: 0; }
.product-demo-rail { flex: 0 0 120px; display: grid; align-content: start; gap: var(--size-2-3); padding: var(--size-4-2); overflow: hidden; background: var(--background-secondary); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-rail-title { color: var(--text-faint); font-weight: var(--font-semibold); }
.product-demo-rail-item { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-rail-item.is-active { color: var(--text-normal); font-weight: var(--font-semibold); }
.product-demo-body { flex: 1 1 0; display: flex; flex-direction: column; gap: var(--size-4-2); min-width: 0; padding: var(--size-4-3); overflow: hidden; }
.product-demo-body > * { flex: none; }
.product-demo-body > .hel-board { flex: 1 1 0; --hel-board-gap: var(--size-4-2); --hel-board-lane-width: calc((100% - (var(--product-demo-lanes, 3) - 1) * var(--size-4-2)) / var(--product-demo-lanes, 3)); }
.product-demo-head { display: flex; align-items: center; gap: var(--size-4-1); color: var(--text-muted); font-size: var(--font-ui-small); }
.product-demo-head-icon { display: inline-flex; flex: none; }
.product-demo-head-icon .svg-icon { width: var(--icon-s); height: var(--icon-s); }
.product-demo-head-text { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.product-demo-heading { font-size: var(--font-ui-large); font-weight: var(--font-semibold); }
.product-demo-link { color: var(--text-accent); text-decoration: underline; }
.product-demo-body pre.hel-code-block { white-space: pre-wrap; overflow-wrap: anywhere; }
/* The snippet wraps in a narrow pane, so this demo's window is taller. :where() lets a page set its own height. */
:where(.product-demo[data-demo="theme"]) { --product-demo-height: 344px; }
.product-demo-chips, .product-demo-choices { display: flex; flex-wrap: wrap; gap: var(--size-4-2); }
.product-demo-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--size-4-2); border-top: 1px solid var(--background-modifier-border); padding: var(--size-2-2) var(--size-4-2); color: var(--text-muted); font-size: var(--font-ui-smaller); }
.product-demo-caption { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

/* Under 480px the side column goes, as in a narrow pane of the app. */
@container (width < 480px) {
	.product-demo-rail { display: none; }
	.product-demo-body { padding: var(--size-4-2); gap: var(--size-4-1); }
}

/* What a step added or changed comes in; the line being typed has a caret. */
.product-demo-in { animation: product-demo-in 320ms ease-out both; }
.product-demo-typing::after { content: ""; display: inline-block; width: 1px; height: 1em; margin-inline-start: 1px; vertical-align: text-bottom; background: currentColor; animation: product-demo-caret 1s steps(1) infinite; }
@keyframes product-demo-in {
	from { opacity: 0; transform: translateY(6px); }
}
@keyframes product-demo-caret {
	50% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
	.product-demo-in, .product-demo-typing::after { animation: none; }
}

.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.stage .product-demo-caption{white-space:normal;text-align:center}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage"><figure class="product-demo" data-narrow="true"><div class="product-demo-win"><div class="product-demo-rail"><div class="product-demo-rail-title">Apps</div><div class="product-demo-rail-item">Home</div><div class="product-demo-rail-item">Habits</div><div class="product-demo-rail-item is-active">Reading list</div></div><div class="product-demo-body"><div class="product-demo-head"><span class="product-demo-head-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg></span><span class="product-demo-head-text">Reading list</span></div><div class="hel-card is-compact"><div class="hel-card-head"><span class="hel-card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-book-open" aria-hidden="true"><path d="M12 5v16"></path><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"></path></svg></span><div class="hel-card-title">Reading list</div></div><div class="hel-card-body"><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">The Quiet Orchard</div><span class="hel-badge is-accent hel-list-row-status">Reading</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">A Year of Small Boats</div><span class="hel-badge is-default hel-list-row-status">Next</span></div><div class="hel-list-row"><span class="hel-list-row-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div class="hel-list-row-title">Field Notes on Moss</div><span class="hel-badge is-success hel-list-row-status">Done</span></div></div></div></div></div><figcaption class="product-demo-foot"><span class="product-demo-caption">Open it as a tab, next to your notes</span></figcaption></figure></div>
```

### End card

As approved. Press Restart to replay it.

```mockup
title: End card (animated)
width: 640
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.logo{overflow:visible}
.logo g path{animation:rise .5s cubic-bezier(.2,1.4,.4,1) both;transform-box:fill-box}
.logo g path:nth-child(1){animation-delay:.1s}.logo g path:nth-child(2){animation-delay:.22s}.logo g path:nth-child(3){animation-delay:.34s}.logo g path:nth-child(4){animation-delay:.46s}.logo g path:nth-child(5){animation-delay:.58s}
.logo g path:nth-child(n+6){animation:glint .7s .9s both}
.logo>path{animation:word .4s .8s both}
.card-screen p{animation:word .5s 1.4s both}
@keyframes rise{from{opacity:0;translate:0 -18px;scale:.6}}
@keyframes glint{from{opacity:0}50%{opacity:1;filter:brightness(2)}}
@keyframes word{from{opacity:0}}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage card-screen"><svg height="64" class="logo on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="64" class="logo on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><p>Your notes, your apps</p></div>
```

```mockup
title: End card: narrow
width: 360
height: 388
<style>
.stage{box-sizing:border-box;height:360px;display:flex;flex-direction:column;background:var(--background-secondary-alt);color:var(--text-normal);overflow:hidden}
.card-screen{align-items:center;justify-content:center;text-align:center;gap:var(--size-4-3);padding:var(--size-4-4);background:var(--background-primary)}
.card-screen h1{margin:0;font-size:var(--h1-size)}
.card-screen p{margin:0;color:var(--text-muted);font-size:var(--font-ui-large)}
.stage .product-demo{--product-demo-height:0px;height:360px;box-sizing:border-box;gap:var(--size-4-3);padding:var(--size-4-4);border:0;border-radius:0;background:transparent}
.stage .product-demo-win{min-height:0;background:var(--background-primary);border:2px solid var(--background-modifier-border);border-radius:var(--radius-l);overflow:hidden}
.stage .product-demo[data-narrow] .product-demo-win{container-type:inline-size;width:300px;align-self:center}
.stage .product-demo-foot{justify-content:center;background:var(--background-primary);border:1px solid var(--background-modifier-border);border-radius:var(--radius-m);padding:var(--size-4-2) var(--size-4-3);color:var(--text-normal);font-size:var(--font-ui-large);font-weight:var(--font-semibold)}
.logo{overflow:visible}
.logo g path{animation:rise .5s cubic-bezier(.2,1.4,.4,1) both;transform-box:fill-box}
.logo g path:nth-child(1){animation-delay:.1s}.logo g path:nth-child(2){animation-delay:.22s}.logo g path:nth-child(3){animation-delay:.34s}.logo g path:nth-child(4){animation-delay:.46s}.logo g path:nth-child(5){animation-delay:.58s}
.logo g path:nth-child(n+6){animation:glint .7s .9s both}
.logo>path{animation:word .4s .8s both}
.card-screen p{animation:word .5s 1.4s both}
@keyframes rise{from{opacity:0;translate:0 -18px;scale:.6}}
@keyframes glint{from{opacity:0}50%{opacity:1;filter:brightness(2)}}
@keyframes word{from{opacity:0}}
.on-dark{display:none}.theme-dark .on-dark{display:inline}.theme-dark .on-light{display:none}</style>
<div class="stage card-screen"><svg height="44" class="logo on-light" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#0f5a43" stroke="#0f5a43" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#2fa57d" stroke="#2fa57d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#1d7c5d" stroke="#1d7c5d" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#6fdcb0" stroke="#6fdcb0" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#145f47" stroke="#145f47" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#103a2c"/></svg><svg height="44" class="logo on-dark" xmlns="http://www.w3.org/2000/svg" viewBox="-2 -29.25 206.04 31.65"><g transform="translate(-0.81 -44.70) scale(0.8125)"><path d="M1 50 L20 27 L28 50 Z" fill="#1f8a66" stroke="#1f8a66" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L32 32 L28 50 Z" fill="#5fd3a6" stroke="#5fd3a6" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L40 50 L28 50 Z" fill="#34b585" stroke="#34b585" stroke-width=".35" stroke-linejoin="round"/><path d="M32 32 L44 28 L40 50 Z" fill="#c4f5df" stroke="#c4f5df" stroke-width=".35" stroke-linejoin="round"/><path d="M44 28 L63 50 L40 50 Z" fill="#2a9c74" stroke="#2a9c74" stroke-width=".35" stroke-linejoin="round"/><path d="M20 27 L23 31 L10 42 L6 43 Z" fill="#fff" fill-opacity="0.35"/><path d="M44 28 L46 31.5 L42 33 Z" fill="#fff" fill-opacity="0.5"/></g><path transform="translate(62.38 0)" d="M6.47-11.64C6.47-14.75 8.40-16.52 11.04-16.52C13.61-16.52 15.19-14.84 15.19-12.01L15.19 0L19.07 0L19.07-12.48C19.07-17.33 16.38-19.90 12.38-19.90C9.69-19.90 7.66-18.72 6.43-16.12L6.43-26.19L2.60-26.19L2.60 0L6.47 0ZM33.09 0.40C37.29 0.40 40.30-1.65 41.23-4.71L37.59-5.57C36.90-3.74 35.29-2.79 33.13-2.79C29.91-2.79 27.73-4.85 27.59-8.65L41.53-8.65L41.53-10.02C41.53-17.10 37.24-19.90 32.76-19.90C27.25-19.90 23.70-15.73 23.70-9.69C23.70-3.59 27.29 0.40 33.09 0.40ZM27.61-11.53C27.82-14.36 29.68-16.70 32.77-16.70C35.74-16.70 37.41-14.63 37.70-11.53ZM49.99-26.19L46.12-26.19L46.12 0L49.99 0ZM64.03 0.40C68.23 0.40 71.23-1.65 72.17-4.71L68.53-5.57C67.84-3.74 66.22-2.79 64.06-2.79C60.85-2.79 58.67-4.85 58.53-8.65L72.46-8.65L72.46-10.02C72.46-17.10 68.18-19.90 63.69-19.90C58.19-19.90 54.64-15.73 54.64-9.69C54.64-3.59 58.23 0.40 64.03 0.40ZM58.54-11.53C58.75-14.36 60.62-16.70 63.71-16.70C66.68-16.70 68.35-14.63 68.63-11.53ZM80.93-11.64C80.93-14.75 82.86-16.52 85.50-16.52C88.06-16.52 89.65-14.84 89.65-12.01L89.65 0L93.51 0L93.51-12.48C93.51-17.33 90.84-19.90 86.83-19.90C84.06-19.90 82.00-18.65 80.77-15.87L80.75-19.65L77.06-19.65L77.06 0L80.93 0ZM99.08 0L102.94 0L102.94-19.65L99.08-19.65ZM101.03-22.66C102.36-22.66 103.47-23.68 103.47-24.94C103.47-26.23 102.36-27.25 101.03-27.25C99.69-27.25 98.59-26.23 98.59-24.94C98.59-23.68 99.69-22.66 101.03-22.66ZM116.91-19.65L112.99-19.65L112.99-24.33L109.12-24.33L109.12-19.65L106.26-19.65L106.26-16.51L109.12-16.51L109.12-4.99C109.12-1.65 111.18 0.26 114.75 0.26C115.64 0.26 116.63 0.14 117.45-0.14L116.77-3.23C116.29-3.13 115.54-3.02 115.13-3.02C113.61-3.02 112.99-3.73 112.99-5.31L112.99-16.51L116.91-16.51ZM129.59 0.40C133.79 0.40 136.80-1.65 137.73-4.71L134.09-5.57C133.41-3.74 131.79-2.79 129.63-2.79C126.41-2.79 124.23-4.85 124.09-8.65L138.03-8.65L138.03-10.02C138.03-17.10 133.74-19.90 129.26-19.90C123.76-19.90 120.21-15.73 120.21-9.69C120.21-3.59 123.79 0.40 129.59 0.40ZM124.11-11.53C124.32-14.36 126.18-16.70 129.28-16.70C132.25-16.70 133.92-14.63 134.20-11.53Z" fill="#dff7ec"/></svg><p>Your notes, your apps</p></div>
```

## Decisions to lock

| Decision | Choice |
|---|---|
| Placement | Title card and end card fill the frame, centred. Caption bar in its own box under the window |
| Icon or text | No play button or other control in a video. The window's contents keep their own icons |
| Lines | Title, line under it and caption are one line each; caption at most 45 characters |
| When empty | The window never shows empty: the step after the title already has text. A demo with no `title` records as today: no cards, no sound |
| Words for `build` | "An app from your notes" and "Describe it, and an agent builds it" |
| The `build` videos | Made to check the work, not committed: `build` is not one of the new videos |
| Sound | Made from numbers by a script, the same every run. Music quiet under the effects |

**Parts.** The window draws `ui.card`, `ui.listRow`, `ui.badge`/`ui.chip`, `ui.chat` and `ui.codeBlock` as the demos already do. The title card, frame, caption bar and end card are new and belong to the recording page only; the design system lacks them and they are not added to it.

**Still open.** I cannot judge how the music sounds. Listen to the first video; changing it is one file.

## Plan

| File (`packages/demos`) | Change |
|---|---|
| `src/demos/build.js` | `title`, `subtitle` |
| `src/frame.js`, `src/Demo.jsx` | Step key `narrow`, kept until a step sets `false`; `data-narrow` on the figure |
| `src/demos.css` | `[data-narrow]`: window 300px wide and its own query container |
| `scripts/cards.jsx` (new), `page.jsx`, `page.css` | Marker, title card (2 s), demo, end card (2.5 s); logo SVGs imported as text |
| `scripts/sound.mjs` (new) | Cue list from the steps and their times; writes a WAV |
| `scripts/sync.mjs` (new), `record.mjs` | Find the marker, cut there, pass the WAV, check H.264 and AAC with ffprobe |
| `scripts/encode.mjs` | Optional audio input (AAC); without one, as today |
| `test/`, `README.md` | Cue times, encode arguments, `narrow`; how videos are made |

**Sync.** The page covers itself in one flat marker colour for 300 ms, then starts the title card. It notes the time of that start and of every change of the demo's `data-step`. `record.mjs` finds the first frame after the marker (`fps=25,scale=1:1` raw frames), cuts the video there and keeps 2 s + the demo + 2.5 s.

**Sound.** 48 kHz. A slow four-chord pad with a 0.5 s fade in and 1 s fade out; a tick burst across each step whose frame has a typing line; a pop for any other step that adds something; the chime 1.25 s into the end card, when the glint peaks.

**Check.** `pnpm test`, `pnpm check:size`, `node scripts/design-check.mjs packages/demos`, `record -- --only build --publish`, then `ffprobe`: 1280x720 H.264, AAC, at most 5 MB. Look at stills from the title, a typing step, the last step and the end card, in both themes. Check `narrow` with a temporary step, not committed. Delete the two `build` MP4s before committing.
