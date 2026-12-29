// What a card shows, from its fields: its icon and name for the top, and whether it is a running app.
import { appIn, text, type Card } from './format';

export const IMAGES = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif', 'bmp'];
const VIDEOS = ['mp4', 'webm', 'mov', 'mkv', 'ogv'];
const SOUNDS = ['mp3', 'wav', 'm4a', 'ogg', 'flac', '3gp', 'opus'];

export type Shows = 'text' | 'app' | 'note' | 'image' | 'video' | 'audio' | 'file' | 'link' | 'unknown';

export const extensionOf = (path: string): string => /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? '';

export function showsOf(card: Card): Shows {
  if (card.type === 'text') return appIn(text(card, 'text')) ? 'app' : 'text';
  if (card.type === 'link') return 'link';
  if (card.type !== 'file') return 'unknown';
  const ext = extensionOf(text(card, 'file'));
  if (ext === 'md') return 'note';
  if (IMAGES.includes(ext)) return 'image';
  if (VIDEOS.includes(ext)) return 'video';
  return SOUNDS.includes(ext) ? 'audio' : 'file';
}

export const ICONS: Record<Shows, string> = {
  text: 'type', app: 'layout-grid', note: 'file-text', image: 'image', video: 'film', audio: 'music', file: 'file', link: 'globe', unknown: 'square-dashed',
};

/** The name at the top of a card. `appName` knows what an app calls itself. */
export function nameOf(card: Card, appName: (id: string) => string): string {
  const shows = showsOf(card);
  if (shows === 'app') return appName(appIn(text(card, 'text'))!);
  if (shows === 'text') return 'Text';
  if (shows === 'link') return text(card, 'url').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') || 'Web page';
  if (shows === 'unknown') return card.type;
  const file = text(card, 'file').split('/').pop() ?? '';
  const part = text(card, 'subpath').replace(/^#\^?/, '').split('#').filter(Boolean).join(' › ');
  const name = shows === 'note' ? file.replace(/\.md$/i, '') : file;
  return part ? `${name} › ${part}` : name;
}

/** What a card's inside is drawn from: it is drawn again only when this changes, so moving a card never restarts an app. */
export const contentKey = (card: Card): string => JSON.stringify(['type', 'text', 'file', 'subpath', 'url'].map((k) => card[k]));

const PRESET: Record<string, string> = { '1': 'red', '2': 'orange', '3': 'yellow', '4': 'green', '5': 'cyan', '6': 'purple' };

/** A colour set in Obsidian: one of its six, taken from the theme, or one of the user's own. */
export function colourOf(raw: Readonly<Record<string, unknown>>): string {
  const c = text(raw, 'color');
  if (PRESET[c]) return `var(--color-${PRESET[c]})`;
  return /^#[0-9a-f]{3,8}$/i.test(c) ? c : '';
}
