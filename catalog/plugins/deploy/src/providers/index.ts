import type { Services } from '../services';
import { cloudflare } from './cloudflare';
import { firebase } from './firebase';
import { netlify } from './netlify';
import { aws } from './aws';
import { cloudrun } from './cloudrun';
import { alone, pair } from './pair';
import { supabase } from './supabase';
import type { Provider } from './types';

/** Suggested first. A new provider is a file in this folder and a line here. */
export const providers = (services: Services): Provider[] => {
  const data = supabase(services);
  const amplify = aws(services);
  return [firebase, cloudflare(services), pair(data, netlify), pair(data, amplify), alone(netlify), alone(amplify), cloudrun(services)];
};
