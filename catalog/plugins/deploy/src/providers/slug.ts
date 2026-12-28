import { randomBytes } from 'node:crypto';
import type { Source } from '../pack';

/** The app's id with six random digits behind it: at most 29 characters, lower case, fit for a web address. */
export const slugId = (source: Source): string =>
  `${source.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 22).replace(/-+$/, '') || 'app'}-${randomBytes(3).toString('hex')}`;
