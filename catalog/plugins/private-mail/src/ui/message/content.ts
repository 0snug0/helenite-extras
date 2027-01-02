// What a message holds beyond its row in the database: its HTML and its files, read from the raw bytes each time it is opened.
import PostalMime from 'postal-mime';
import type { Attached } from './attachments';
import { contentId } from './frame';

export interface Content {
  /** Empty: the message is plain text. */
  html: string;
  /** Pictures the HTML may show, by Content-ID, as `data:` addresses. */
  inline: Map<string, string>;
  files: (Attached & { contentId: string | null })[];
}

const PICTURE = /^image\/(?:png|jpe?g|gif|webp|bmp|avif|svg\+xml)$/i;

const bytesOf = (content: ArrayBuffer | Uint8Array | string): Uint8Array =>
  typeof content === 'string' ? new TextEncoder().encode(content) : new Uint8Array(content);

/** `unreadable`: the whole message is offered as a file, since nothing else can be shown. */
export async function readContent(raw: Uint8Array, unreadable: boolean): Promise<Content> {
  const whole: Content = { html: '', inline: new Map(), files: [{ name: 'message.eml', content: raw, contentId: null }] };
  if (unreadable) return whole;
  const mail = await PostalMime.parse(raw);
  const inline = new Map<string, string>();
  const files = mail.attachments.map((a) => {
    const content = bytesOf(a.content);
    const id = a.contentId ? contentId(a.contentId) : null;
    if (id && PICTURE.test(a.mimeType)) inline.set(id, `data:${a.mimeType.toLowerCase()};base64,${Buffer.from(content).toString('base64')}`);
    return { name: a.filename || (a.mimeType === 'message/rfc822' ? 'message.eml' : 'attachment'), content, contentId: id };
  });
  return { html: mail.html?.trim() ?? '', inline, files };
}
