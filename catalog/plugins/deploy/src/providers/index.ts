import type { Services } from '../services';
import { cloudflare } from './cloudflare';
import { firebase } from './firebase';
import type { Provider } from './types';

/** Suggested first. A new provider is a file in this folder and a line here. */
export const providers = (services: Services): Provider[] => [firebase, cloudflare(services)];
