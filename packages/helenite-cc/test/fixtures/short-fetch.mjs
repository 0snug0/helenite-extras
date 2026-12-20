// Preloaded into the hook client by hook-client.test.mjs: node's fetch gives up on a reply after 300 s of its own accord.
// This makes that limit half a second, so a client that waits with fetch is caught without a five-minute test.
await fetch('data:,').catch(() => {}); // creates the default dispatcher, under .2 in newer versions of node
const KEY = [2, 1].map((n) => Symbol.for(`undici.globalDispatcher.${n}`)).find((k) => globalThis[k]);
const Agent = globalThis[KEY].constructor;
globalThis[KEY] = new Agent({ headersTimeout: 500, bodyTimeout: 500 });
