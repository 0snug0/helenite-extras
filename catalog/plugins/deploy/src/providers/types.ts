// What the plugin needs of a provider. Each one is a file in this folder; the view and the order of work are shared.
import type { Files, Kind, Source } from '../pack';
import type { Marks, OnlineNotes } from '../sync';
import type { PageConfig } from '../web/db';

/** One app or site that is online, or was started. Kept in the project's config folder (state.ts). */
export interface Online {
  /** Its name with the provider: the site, and the app's key in the database. */
  id: string;
  source: Source;
  provider: string;
  account: string;
  project: string;
  /** Lower-case emails. Null: anyone, for a site. */
  people: string[] | null;
  url: string;
  /** What this plugin made for it, noted as soon as it exists, so that Remove finds it. */
  made: Record<string, string>;
  /** When it was last put online whole. Absent: it never was. */
  at?: number;
  /** Why the last try failed. */
  error?: string;
  /** Something only the user can do, and where. */
  todo?: { text: string; url: string };
  /** Hash of the page files that are online. */
  pages?: string;
  /** Hash of the app's settings that are online. */
  settings?: string;
  /** Which notes are online: the patterns it was put online with. */
  access?: { read: string; write: string };
  marks: Marks;
}

export type ToolState = { state: 'ready'; account: string } | { state: 'missing' | 'signed-out' | 'failed'; message: string };

/** What putting something online would do, read without changing anything. */
export interface Plan {
  creates: string[];
  /** What can cost money. Shown as a warning; empty when nothing can. */
  costs: string[];
  /** Good to know, such as the plan the project is on. */
  facts: string[];
}

export interface Setup {
  name: string;
  settings: Record<string, unknown>;
  access: { read: string; write: string };
  people: string[];
  /** The app's saved data on this computer, for an app that is new online. */
  data: Record<string, unknown>;
}

/** Work on one app: the tool is running, with one account and one project. */
export interface Session {
  /** The database, its access rules, then who may open the app. Throws unless a stranger is refused afterwards. */
  prepare(o: Setup, step: (text: string) => void): Promise<void>;
  setPeople(o: Pick<Setup, 'people' | 'access'>): Promise<void>;
  notes: OnlineNotes;
  /** What the app saved online, by key. */
  data(): Promise<Record<string, unknown>>;
  /** Puts the pages online. `build` gets what the page must know; a site ignores it. */
  publish(o: { spa: boolean; code: boolean; build: (page: Omit<PageConfig, 'title' | 'entry' | 'icons'> | null) => Files }, step: (text: string) => void): Promise<void>;
  /** Deletes what this plugin made for the app, and nothing else. Safe to run again. */
  remove(step: (text: string) => void): Promise<void>;
  close(): void;
}

export interface Provider {
  id: string;
  name: string;
  kinds: Kind[];
  install: string;
  signIn: string;
  /** How people prove who they are. */
  signInHint: string;
  state(): Promise<ToolState>;
  projects(account: string): Promise<{ id: string; name: string }[]>;
  /** The command that makes a new project, run when something is put online in it. */
  createProject(account: string, id: string, name: string): Promise<void>;
  validProjectId(id: string): boolean;
  newId(source: Source): string;
  url(id: string): string;
  /** The provider's own page for it: logs, use and costs. */
  page(record: Online): string;
  plan(o: { account: string; project: string; newProject: boolean; source: Source }): Promise<Plan>;
  open(record: Online, saved: () => Promise<void>): Promise<Session>;
  /** What stays after Remove, that only the user can delete. */
  leaves(record: Online): string[];
}
