// What a host of apps' databases must be able to do. Each is a file here (cloudflare.ts, supabase.ts); the steps of a move
// (move.ts) and the screens are shared.
import type { ToolState } from '../providers/types';
import type { HostId } from './helenite';
import type { Holder } from './keys';

/** An app's database at a host. Kept in deploy.json, without any key. */
export interface Hosted {
  app: string;
  appName: string;
  host: HostId;
  /** The email the host's tool was signed in with. */
  account: string;
  /** The Cloudflare account or the Supabase project it is in, and what that is called. */
  project: string;
  place: string;
  name: string;
  /** Empty until it is online. */
  address: string;
  keys: Holder[];
  /** `making`: a move into it is not finished. `old`: the app moved away, and it is kept as a backup. */
  state: 'making' | 'live' | 'old';
  at?: number;
  /** What this plugin made for it, noted as soon as it exists. */
  made: Record<string, string>;
}

export type Step = (text: string) => void;
export interface Fact { key: string; value: string }

export interface DbHost {
  id: HostId;
  name: string;
  state(): Promise<ToolState>;
  /** How the form asks where in the account. */
  place: { label: string; hint: string; /** A new one can be made. */ fresh?: string };
  places(): Promise<{ id: string; name: string }[]>;
  /** One line for the form. */
  free: string;
  /** Said in the form before anything else. */
  warning?(app: string): string;
  costs(rowsWritten: number, bytes: number): Fact[];
  /** What would stop or outlast the free plan with this much. */
  tooMuch(rowsWritten: number, bytes: number): string | null;
  /** How many rows the move writes there, as the host counts them. */
  written(tables: { rows: number; indexes: number }[]): number;
  creates(name: string, project: string | null): string[];
  /** Throws when something of this name is there that this plugin did not make. Changes nothing. */
  look(h: Hosted): Promise<void>;
  /** The database, and its gateway with no one on its list. Safe to run again. Fills in `address`. */
  make(h: Hosted, saved: () => Promise<void>, step: Step): Promise<void>;
  /** Tells the gateway who is on the list. It counts within a minute. */
  setKeys(h: Hosted): Promise<void>;
  /** Tries what else could open it at this host. Throws when it does. */
  checkClosed?(h: Hosted, tables: string[]): Promise<void>;
  /** Deletes what this plugin made for it, with all its rows. */
  remove(h: Hosted, saved: () => Promise<void>): Promise<void>;
  page(h: Hosted): string;
  limits: { rowBytes: number; strict: boolean };
}

/** What a database is called at its host. */
export const nameOf = (app: string): string => `helenite-${app.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`.slice(0, 54).replace(/-$/, '');
export const taken = (what: string, name: string, where: string) => `${where} already has a ${what} called ${name} that this plugin did not make. It is left alone. Rename or delete it there, or give the app another id.`;
