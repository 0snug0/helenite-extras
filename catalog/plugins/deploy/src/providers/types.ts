// What the plugin needs of a provider. Each one is a file in this folder; the view and the order of work are shared. A
// provider is whole (Firebase, Cloudflare), or joined in pair.ts from a data provider and a page host (parts.ts).
import type { Files, Kind, Source } from '../pack';
import type { Hosted } from '../db/host';
import type { Marks, OnlineNotes } from '../sync';
import type { WorkerDomain } from './worker-domain';

/** A page of the provider's, and what the button that opens it is called. */
export interface Link {
  url: string;
  label: string;
}

/** The user's own address of an app with its own Worker, beside its workers.dev one. */
export interface OwnDomain {
  host: string;
  zone: { id: string; name: string };
  /** `adding`: it is not the app's yet. That stays when a step stopped. */
  state: 'adding' | 'waiting' | 'active' | 'failed';
  /** Why it is not added, or failed. */
  why?: string;
  link?: Link;
  /** What helps: going on with adding, or looking at what is there now. Absent: trying the address again. */
  fix?: 'retry' | 'check';
  /** When it was added. */
  since?: number;
  /** What the user agreed to replace, by its key. Nothing else is. */
  replaces: string[];
}

/** Who can open an app: everyone in Sign-in, people named for it, or no one (an own Worker only). */
export type Who = 'list' | 'own' | 'none';

/** One app or site that is online, or was started. Kept in the project's config folder (state.ts). */
export interface Online {
  /** Its name with the provider: the site, and the app's key in the database. */
  id: string;
  source: Source;
  provider: string;
  account: string;
  project: string;
  /** The page host's own sign-in, when that is another tool than the data's, and the team the site is in. */
  host?: { account: string; team: string; region?: string };
  /** What the provider's own fields asked, by field id. */
  extra?: Record<string, string>;
  /** Lower-case emails. Null: anyone, for a site. */
  people: string[] | null;
  /** Absent: `own`, and for an own Worker that takes part in Sign-in `list`. */
  who?: Who;
  /** An own Worker that takes part: what it was last given, and the addresses its code online says. `saved`: of the client. */
  signedIn?: { client: string; saved: number; people: string[]; callback: string; private: string };
  /** It did not refuse a stranger, or that could not be checked. */
  door?: { state: 'open' | 'odd' | 'unknown'; why: string };
  url: string;
  domain?: OwnDomain;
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

export type ToolState =
  | { state: 'ready'; account: string; /** Said in place of the account, when there is more than one. */ says?: string }
  /** Signed in, but something else is missing: what (one line, and shorter for a narrow pane), and what to do about it. */
  | { state: 'needs'; account: string; what: string; short: string; message: string; /** It is fixed in Helenite's Settings. */ settings?: boolean }
  | { state: 'missing' | 'signed-out'; message: string; /** Which tool it is about, and what to run, when the provider has more than one or the tool is there but too old. */ what?: string; command?: string; title?: string }
  | { state: 'failed'; message: string }
  /** Cannot be used here, and nothing on this computer changes that. */
  | { state: 'refused'; message: string };

/** What putting something online would do, read without changing anything. */
export interface Plan {
  creates: string[];
  /** What can cost money. Shown as a warning; empty when nothing can. */
  costs: string[];
  /** Good to know, such as the plan the project is on. */
  facts: string[];
  /** What the user has to do once, after it is online. */
  after?: string[];
  /** What is there already and is used as it is. */
  found?: string[];
  /** What is there is put online by something else until now: this name, and its code is replaced. */
  takesOver?: string;
  /** Commands run on this computer first, and in which folder. */
  runs?: { command: string; folder: string }[];
  /** The project's name, where its id says nothing. */
  project?: string;
  /** What the user has to do once before it can go online, and where. */
  first?: { text: string; url: string }[];
}

/** What an app with its own Worker gets of Sign-in. */
export interface SignInGiven {
  /** Null: the one it has stays. */
  client: { id: string; secret: string; saved: number } | null;
  /** No one: its web page is closed. */
  people: string[];
  callback: string;
  private: string;
}

export interface Setup {
  name: string;
  settings: Record<string, unknown>;
  access: { read: string; write: string };
  people: string[];
  /** The app's saved data on this computer, for an app that is new online. */
  data: Record<string, unknown>;
  /** For an own Worker that takes part in Sign-in. */
  signIn?: SignInGiven;
}

/** Work on one app: the tool is running, with one account and one project. */
export interface Session {
  /** The database, its access rules, then who may open the app. Throws unless a stranger is refused afterwards. */
  prepare(o: Setup, step: (text: string) => void): Promise<void>;
  setPeople(o: Pick<Setup, 'people' | 'access' | 'signIn'>): Promise<void>;
  notes: OnlineNotes;
  /** What the app saved online, by key. */
  data(): Promise<Record<string, unknown>>;
  /** Puts the pages online. `build` gets what this provider's page must know to sign people in; null for a site. */
  publish(o: { spa: boolean; code: boolean; build: (page: object | null) => Files; /** Files of a server that are programs. */ exec?: string[] }, step: (text: string) => void): Promise<void>;
  /** Deletes what this plugin made for the app, and nothing else. Safe to run again. */
  remove(step: (text: string) => void): Promise<void>;
  /** After a step failed: deletes what this session made, and only that. A provider without it finishes on the next try. */
  undo?(): Promise<void>;
  /** The names of the secrets that are set, and changing one. A value goes in and never comes out. */
  secrets?: { list(): Promise<string[]>; set(name: string, value: string): Promise<void>; clear(name: string): Promise<void> };
  /** Looks again whether what only the user can do (`Online.todo`) is done. */
  look?(): Promise<void>;
  close(): void;
}

/** One more row of the form. */
export interface ExtraField {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  /** Shown in Check when it is left empty. */
  empty: string;
  /** What is wrong with it, or null. */
  check(value: string): string | null;
  /** What there is to pick from. With it the row is a list, and nothing is picked at first. */
  options?(): Promise<{ id: string; name: string }[]>;
}

/** A button on the provider's row: it opens a screen of the view, or the form that connects an account (a token). */
export type ProviderAction = { id: string; icon: string; label: string } & ({ screen: 'agents' } | { connect: string });

/** How agents reach the provider themselves. */
export interface Agents {
  title: string;
  /** One line above the command. */
  text: string;
  command: string;
  /** A skill that tells agents what to leave alone. */
  skill: { path: string; text(online: Online[], listFile: string): string };
}

/** A limit of the provider's free plan for a day (UTC). The whole account shares it. */
export interface Limit {
  id: string;
  /** "Rows written", and in front of a bar in the list "Row writes". */
  title: string;
  label: string;
  free: number;
}
/** What one thing in the account used of a limit. `part` tells whose it is, and is empty when no app's can be told. */
export interface Used {
  limit: string;
  part: string;
  name: string;
  used: number;
}
/** How a provider tells what an account used today. */
export interface DayUse {
  /** What the plan that sets the limits is called. */
  plan: string;
  limits: Limit[];
  /** `account`: the record's `project`. Only reads. */
  read(account: string, day: string): Promise<Used[]>;
  /** What in the account is this app's. */
  parts(record: Online, databases: Hosted[]): string[];
}

export interface Provider {
  id: string;
  name: string;
  kinds: Kind[];
  /** Another provider in its place for things of this kind, with a state, form and steps of its own. */
  for?(kind: Kind): Provider | undefined;
  install: string;
  signIn: string;
  /** The page's own code, which signs people in and runs the app. Built from src/web/<id>.ts. */
  script: string;
  /** The form's wording, and what only this provider asks. */
  form: {
    /** How people prove who they are. */
    signIn: string;
    /** The same in a few words, for a row. */
    method?: string;
    emails: string;
    /** What `project` is there. The row shows when there is something to pick or a new one can be made. */
    project: { label: string; hint: string; /** The row always shows, and with more than one nothing is picked for the user. */ pick?: boolean };
    /** Who can get the app's page files. */
    files: string;
    fields: ExtraField[];
    /** The user picks which signed-in account to use, and every command names it. */
    account?: { label: string; hint: string; options(): Promise<{ id: string; name: string }[]> };
    /** Said above the button, before Check. */
    warning?: string;
  };
  state(): Promise<ToolState>;
  projects(account: string): Promise<{ id: string; name: string }[]>;
  /** Makes a new project when something is put online in it, and gives its id. `check` says what is wrong with a name, or null. */
  newProject?: { check(id: string): string | null; create(account: string, id: string): Promise<string> };
  /** `dir`, here and below: the app's own folder on this computer. */
  newId(source: Source, dir: string): string;
  address(o: { id: string; project: string; extra: Record<string, string> }): Promise<string>;
  /** The provider's own pages for it: logs, use and costs. */
  pages(record: Online): { name: string; url: string }[];
  plan(o: { account: string; project: string; newProject: boolean; source: Source; extra: Record<string, string>; /** Anyone may open it. */ open?: boolean; dir: string }): Promise<Plan>;
  open(record: Online, saved: () => Promise<void>, dir: string): Promise<Session>;
  /** The secrets the app asks for, in its own words. */
  secretNotes?(dir: string): { name: string; description: string }[];
  /** The work on an address of the user's own for something that is online. Throws `NeedsToken` without a token. */
  domain?(record: Online): Promise<WorkerDomain>;
  /** Opens an app that takes part in Sign-in as a stranger, and notes in the record what came of it. */
  door?(record: Online): Promise<void>;
  /** What the account used of the free limits today. Absent: it cannot be told. */
  usage?: DayUse;
  /** What stays after Remove, that only the user can delete. */
  leaves(record: Online): string[];
  /** Where that is, when it is not the provider's own name. */
  leavesIn?: string;
  actions?(state: ToolState): ProviderAction[];
  agents?: Agents;
}
