// What fills the tab: a picture (fit, or actual size you drag), or the browser's own video and sound player.
import type { Kind } from './kinds';

export interface StageHandlers {
  /** The file is read: its size in pixels, when it has one. */
  onReady(width?: number, height?: number): void;
  onError(): void;
  /** The picture switched between fit and actual size. */
  onZoom(actual: boolean): void;
}

export interface Stage {
  /** Switches a picture between fit and actual size. */
  toggle(): void;
  /** Stops playing and lets go of the file. */
  stop(): void;
}

/** Pointer travel that makes a press a drag rather than a click. */
const DRAG = 4;

export function drawStage(el: HTMLElement, kind: Kind, src: string, name: string, on: StageHandlers): Stage {
  if (kind === 'image') return picture(el, src, name, on);
  const media = document.createElement(kind);
  media.controls = true;
  media.preload = 'metadata';
  media.setAttribute('aria-label', name);
  media.addEventListener('loadedmetadata', () => {
    const v = media as HTMLVideoElement;
    on.onReady(v.videoWidth, v.videoHeight);
  });
  media.addEventListener('error', () => on.onError());
  media.src = src;
  el.appendChild(media);
  return {
    toggle: () => {},
    stop: () => {
      media.pause();
      media.removeAttribute('src');
      media.load();
      media.remove();
    },
  };
}

function picture(el: HTMLElement, src: string, name: string, on: StageHandlers): Stage {
  const img = document.createElement('img');
  img.alt = name;
  img.draggable = false;
  let actual = false;
  let press: { x: number; y: number; left: number; top: number; moved: boolean } | null = null;
  const set = (next: boolean) => {
    actual = next;
    el.classList.toggle('is-actual', actual);
    if (actual) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
    on.onZoom(actual);
  };
  img.addEventListener('load', () => {
    // An SVG with no size of its own would draw as nothing.
    img.classList.toggle('is-sizeless', !img.naturalWidth);
    on.onReady(img.naturalWidth, img.naturalHeight);
  });
  img.addEventListener('error', () => on.onError());
  img.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
    img.setPointerCapture(e.pointerId);
  });
  img.addEventListener('pointermove', (e) => {
    if (!press) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (Math.abs(dx) > DRAG || Math.abs(dy) > DRAG) press.moved = true;
    if (actual && press.moved) {
      el.scrollLeft = press.left - dx;
      el.scrollTop = press.top - dy;
    }
  });
  img.addEventListener('pointerup', () => {
    const click = press && !press.moved;
    press = null;
    if (click) set(!actual);
  });
  img.addEventListener('pointercancel', () => (press = null));
  img.src = src;
  el.appendChild(img);
  return {
    toggle: () => set(!actual),
    stop: () => {
      el.classList.remove('is-actual');
      img.remove();
    },
  };
}
