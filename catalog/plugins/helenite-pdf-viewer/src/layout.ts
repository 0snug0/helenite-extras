// Where each page lies in the scroller. Plain numbers, so a file of 500 pages needs elements only for those on screen.
import { POINT, clampZoom, fitZoom, type Place } from './place';

/** A page's size in points, turned the way it is shown. */
export interface Size {
  width: number;
  height: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export class Layout {
  boxes: Box[] = [];
  zooms: number[] = [];
  width = 0;
  height = 0;

  /** `room` is the scroller's inner width, `pad` the space around the pages and `gap` the space between them. */
  constructor(sizes: Size[], zoom: number | null, room: number, pad: number, private gap: number) {
    let top = pad;
    let widest = 0;
    for (const size of sizes) {
      const at = zoom === null ? fitZoom(size.width, room - 2 * pad) : clampZoom(zoom);
      const width = Math.floor(size.width * at * POINT);
      const height = Math.floor(size.height * at * POINT);
      this.boxes.push({ left: 0, top, width, height });
      this.zooms.push(at);
      widest = Math.max(widest, width);
      top += height + gap;
    }
    this.width = Math.max(room, widest + 2 * pad);
    this.height = top - gap + pad;
    for (const box of this.boxes) box.left = Math.floor((this.width - box.width) / 2);
  }

  /** The page at a height, or the next one below it (counted from 0). */
  pageAt(y: number): number {
    let lo = 0;
    let hi = this.boxes.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const box = this.boxes[mid]!;
      if (box.top + box.height <= y) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /** The place whose top edge is at this height. */
  placeAt(y: number): Place {
    const i = this.pageAt(y);
    const box = this.boxes[i]!;
    return { page: i + 1, top: Math.min(1, Math.max(0, (y - box.top) / box.height)) };
  }

  /** The height of a place. The top of a page shows the space above it too. */
  yOf(place: Place): number {
    const i = Math.min(place.page, this.boxes.length) - 1;
    const box = this.boxes[i]!;
    if (place.top > 0) return box.top + place.top * box.height;
    return i ? box.top - this.gap : 0;
  }

  /** How far to scroll sideways: a page that fits is in the middle, of a wider one no more than its edge is passed. */
  xOf(place: Place, now: number, room: number, pad: number): number {
    const box = this.boxes[Math.min(place.page, this.boxes.length) - 1]!;
    const from = box.left - pad;
    const to = box.left + box.width + pad - room;
    return to <= from ? (from + to) / 2 : Math.min(to, Math.max(from, now));
  }

  /** The first page that is wholly in view, or else the one that takes most of it, counted from 1. */
  mainPage(top: number, height: number): number {
    let best = 0;
    let most = -1;
    for (let i = this.pageAt(top); i < this.boxes.length && this.boxes[i]!.top < top + height; i++) {
      const box = this.boxes[i]!;
      const seen = Math.min(box.top + box.height, top + height) - Math.max(box.top, top);
      if (seen >= box.height - 1) return i + 1;
      if (seen > most + 1) [best, most] = [i, seen];
    }
    return best + 1;
  }
}
