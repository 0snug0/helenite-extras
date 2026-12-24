// Imported before Prism's core. `manual` stops Prism colouring the whole page by itself; what was there is put back by
// prism-after.ts, because Helenite's `loadPrism` hands a global Prism to other plugins.
export const scope = globalThis as unknown as { Prism?: unknown };
export const had = 'Prism' in scope;
export const before = scope.Prism;
scope.Prism = { manual: true };
