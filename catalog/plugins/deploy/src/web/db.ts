// What an online app needs from its data provider. One file per provider implements it (firebase.ts); api.ts turns it into
// the `api` a Helenite app is given.

export interface WebNote {
  path: string;
  text: string;
  /** When it was last changed, in ms. */
  mtime: number;
}

/** What the app may do and how it is set up. Only signed-in people are given it. */
export interface WebConfig {
  name: string;
  settings: Record<string, unknown>;
  /** Regular expressions over note paths (paths.ts). */
  read: string;
  write: string;
}

export interface WebDb {
  config(): Promise<WebConfig>;
  notes(): Promise<WebNote[]>;
  /** Changes one note in a transaction: `change` gets its text now, or null when there is none. */
  change(path: string, change: (text: string | null) => string | Promise<string>): Promise<void>;
  stored(): Promise<Record<string, unknown>>;
  store(key: string, value: unknown): Promise<void>;
  unstore(key: string): Promise<void>;
}

/** What the page itself carries, which anyone can read: no note, setting or person. */
export interface PageConfig {
  app: string;
  title: string;
  entry: string;
  icons: Record<string, unknown>;
  database: string;
  firebase: Record<string, string>;
}
