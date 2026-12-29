// Where you are in a PDF, how large it is shown, and the line at the bottom. Plain functions.

/** CSS pixels per PDF point at 100%, where a page has its printed size. */
export const POINT = 96 / 72;
export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 4;
const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];

/** The top edge of the tab: a page, counted from 1, and how far down that page (0 to 1). */
export interface Place {
  page: number;
  top: number;
}

/** `zoom` null fits the pages to the width. */
export interface ViewPlace extends Place {
  zoom: number | null;
}

export const START: ViewPlace = { page: 1, top: 0, zoom: null };

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const clampZoom = (zoom: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));

/** The place in a view state. What the state does not name stays as it is in `now`. */
export function placeOf(state: unknown, now: ViewPlace): ViewPlace {
  const s = (state ?? {}) as Record<string, unknown>;
  const page = num(s.page);
  const zoom = num(s.zoom);
  const at = page === null || page < 1 ? { page: now.page, top: now.top } : { page: Math.floor(page), top: Math.min(1, Math.max(0, num(s.top) ?? 0)) };
  return { ...at, zoom: 'zoom' in s ? (zoom === null ? null : clampZoom(zoom)) : now.zoom };
}

export function stateOf(place: ViewPlace): Record<string, unknown> {
  return { page: place.page, top: Math.round(place.top * 1000) / 1000, zoom: place.zoom === null ? null : Math.round(place.zoom * 1000) / 1000 };
}

/** The page a link names: `#page=4`, also with more behind it (`#page=4&selection=…`). */
export function pageOfLink(subpath: unknown): number | null {
  const m = typeof subpath === 'string' ? /^#?(?:.*&)?page=(\d+)/i.exec(subpath) : null;
  const page = m ? Number(m[1]) : 0;
  return page >= 1 ? page : null;
}

/** The next larger (`dir` 1) or smaller step from any zoom. */
export function stepZoom(zoom: number, dir: 1 | -1): number {
  const next = dir === 1 ? STEPS.find((s) => s > zoom + 0.005) : STEPS.findLast((s) => s < zoom - 0.005);
  return next ?? (dir === 1 ? ZOOM_MAX : ZOOM_MIN);
}

/** Fitted to the width, and no larger than printed. `width` is the page's, in points. */
export const fitZoom = (width: number, room: number): number => Math.min(1, Math.max(0.05, room / (width * POINT)));

export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 999_500) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

export function facts(o: { page?: number; pages?: number; zoom?: number; bytes: number }): string[] {
  const out: string[] = [];
  if (o.pages) out.push(`Page ${o.page} of ${o.pages}`);
  if (o.zoom) out.push(`${Math.round(o.zoom * 100)}%`);
  return [...out, formatSize(o.bytes)];
}

/** A finished PDF ends with `%%EOF`, give or take some bytes. One that is still being written does not. */
export function looksWhole(data: Uint8Array): boolean {
  return new TextDecoder('latin1').decode(data.subarray(-1024)).includes('%%EOF');
}
