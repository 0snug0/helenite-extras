// The two halves a provider can be joined from (pair.ts): a data provider keeps the notes and signs people in, and a page
// host serves the files. A page host can also put a site online alone.
import type { Files, Source } from '../pack';
import type { ExtraField, Online, Plan, Provider, Session, ToolState } from './types';

/** A command-line tool of the provider's own, with the user's sign-in in it. */
export interface Tooled {
  id: string;
  name: string;
  install: string;
  signIn: string;
  state(): Promise<ToolState>;
}

export interface PlanFor {
  account: string;
  project: string;
  newProject: boolean;
  source: Source;
  extra: Record<string, string>;
}

/** What the page host has to know of the data: what the page signs people in with, and the addresses it speaks to. */
export interface PageData {
  page: object;
  connect: string[];
}

export interface DataSession extends Omit<Session, 'publish' | 'undo'> {
  pageData(step: (text: string) => void): Promise<PageData>;
  look(): Promise<void>;
}

export interface DataProvider extends Tooled {
  script: string;
  form: Omit<Provider['form'], 'files'>;
  projects: Provider['projects'];
  newProject?: Provider['newProject'];
  plan(o: PlanFor): Promise<Plan>;
  open(record: Online, saved: () => Promise<void>): Promise<DataSession>;
  page(record: Online): string;
  leaves(record: Online): string[];
}

export interface PageFiles {
  files: Files;
  /** Every address without a file is the app's own page. */
  spa: boolean;
  /** Sent with every file. */
  headers: Record<string, string>;
}

export interface HostSession {
  publish(o: PageFiles, step: (text: string) => void): Promise<void>;
  /** Deletes the site this plugin made. Safe to run again. */
  remove(step: (text: string) => void): Promise<void>;
  close(): void;
}

export interface PageHost extends Tooled {
  /** Its name when it puts a site online by itself. */
  aloneName?: string;
  /** The places a site can go in, such as teams, the account's own first. */
  teams(account: string): Promise<{ id: string; name: string }[]>;
  teamLabel: { label: string; hint: string };
  /** Who can get an app's page files. */
  files: string;
  fields: ExtraField[];
  newId(source: Source): string;
  address(id: string): string;
  /** `team`: the one picked, or null for the account's own. */
  plan(team: string | null, extra: Record<string, string>): Promise<Plan>;
  /** Throws, before anything is changed anywhere, when the pages could not be put online. */
  ready?(record: Online): Promise<void>;
  /** `team`: as in `plan`, for a site that is new. */
  open(record: Online, team: string | null, saved: () => Promise<void>): Promise<HostSession>;
  page(record: Online): string;
}
