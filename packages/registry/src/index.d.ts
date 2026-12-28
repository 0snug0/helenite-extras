export type Kind = 'plugin' | 'theme' | 'app' | 'design-system';

/** What catalog.json holds for an item, and what Helenite's plugin browser reads. */
export type CatalogEntry = {
  id: string;
  name: string;
  kind: Kind;
  description: string;
  author: string;
} & ({ path: string; files: string[]; repo?: never } | { repo: string; path?: never; files?: never });

/** registry/<id>.json, written by the item's author. */
export type RegistryEntry = CatalogEntry & {
  categories?: string[];
  /** https links. */
  screenshots?: string[];
  /** Retired: left out of catalog.json. */
  deprecated?: boolean;
};

/** registry/maintainer.json, written by the maintainer only. */
export interface Maintainer {
  /** The version the maintainer reviewed, by entry id. */
  verified: Record<string, string>;
  /** Plugin ids allowed to match an Obsidian community plugin's. */
  allowShadow: string[];
}

/** official: lives in this repository. verified: the maintainer reviewed this exact version. community: passed the checks. */
export type Badge = 'official' | 'verified' | 'community';

export interface Capability {
  /** For example network, shell, files, eval, secrets, vault, connectors, full-access. */
  id: string;
  /** What it reaches, as text to show: hosts, secret names, note globs. May be empty. */
  detail: string;
  /** declared: the item's manifest says so. detected: the scanner found it in the code. */
  source: 'declared' | 'detected';
}

export interface Health {
  sizeBytes: number;
  /** null: not checked (no lockfile). `vulnerable` names the packages with a known advisory. */
  dependencies: { total: number; vulnerable: string[] } | null;
  /** ISO 8601, or null when unknown. */
  lastRelease: string | null;
  /** Whether the source has tests. */
  tests: boolean;
  /** The Helenite versions the item says it works with, against the current one. */
  helenite: HeleniteSignal;
  /** Open issues of the item's repository, pull requests not counted; null when not checked. */
  openIssues: number | null;
  /** ISO 8601: the last commit to the item's source; null when not checked. */
  lastCommit: string | null;
  /** true: the scanned files were built from the source in this repository. null: not checked (another repository's release). */
  builtFromSource: true | null;
}

/** The scan works these out: none of them is read from the entry file, and null means "not checked". */
export interface HeleniteSignal {
  /** The manifest's `helenite` range, such as ^0.1.0; null when it declares none (it loads on every version). */
  range: string | null;
  /** The Helenite version the range was held against; null when the scan did not know it. */
  current: string | null;
  /** Whether `current` is in `range`; null when the range or the version could not be read. */
  supported: boolean | null;
}

export interface Finding {
  level: 'fail' | 'warn';
  /** A stable name for the rule, such as no-license. */
  rule: string;
  message: string;
  /** The file it was found in, relative to the item; null when it is about the whole item. */
  file: string | null;
}

export interface Change {
  version: string;
  /** ISO 8601, or null when unknown. */
  date: string | null;
  notes: string;
}

/**
 * One item in index.json: its registry file and what the scanner read from its release files. `files` is the hashes,
 * replacing the registry file's list (a path entry's list is its keys).
 */
export type IndexEntry = Pick<RegistryEntry, 'id' | 'name' | 'kind' | 'description' | 'author' | 'categories' | 'screenshots' | 'deprecated'> & {
  repo?: string;
  path?: string;
  /** The scanned version, or null when the item carries none. */
  version: string | null;
  /** ISO 8601. */
  released: string | null;
  license: string | null;
  minHelenite: string | null;
  badge: Badge;
  capabilities: Capability[];
  health: Health;
  findings: Finding[];
  /** Newest first. */
  changelog: Change[];
  /** The item's README.md as written (markdown), at most MAX_README characters; null when it has none. Text by its author: never draw it as HTML. */
  readme: string | null;
  /** The entry's own screenshot links, when the Hub's build copied them and `screenshots` points at the copies. */
  screenshotSources?: string[];
  /** sha256 (hex) of each scanned file, by its name. */
  files: Record<string, string>;
};

/** The published index.json. */
export interface RegistryIndex {
  version: 1;
  /** ISO 8601: when it was built. */
  generated: string;
  entries: IndexEntry[];
}

export const KINDS: Kind[];
export const ROOTS: string[];
export const ID: RegExp;
export const CATEGORIES: string[];
export * from './words.js';
export function safeRelative(p: unknown): boolean;
export function entryProblem(entry: unknown): string | null;
export function catalogFields(entry: CatalogEntry): CatalogEntry;
export function isHttpsUrl(value: unknown): boolean;
export function validateEntry(entry: unknown, id?: string): string[];
export function validateMaintainer(json: unknown): string[];
export function toCatalog(entries: RegistryEntry[]): { version: 1; entries: CatalogEntry[] };

/** What scripts/registry/ read of one item, for scanItem. */
export interface ScanFile {
  name: string;
  size: number;
  /** null when not read (too big). */
  text: string | null;
  sha256?: string;
}

export interface ScanItem {
  files: ScanFile[];
  license?: string | null;
  released?: string | null;
  changelog?: Change[];
  readme?: string | null;
  tests?: boolean;
  /** Whether there is source to read, so minified code can be compared with it. */
  hasSource?: boolean;
  dependencies?: Health['dependencies'];
  /** null or left out: not checked. */
  openIssues?: number | null;
  lastCommit?: string | null;
  /** Findings the reader made, such as a repository with no release. */
  problems?: Finding[];
  /** Nothing could be read: only `problems` is reported about the files. */
  unreadable?: boolean;
}

/** An app.md's frontmatter. Throws when it has none or it cannot be read. */
export function frontmatter(text: string): Record<string, unknown>;

export const MAX_FILE_BYTES: number;
export const WARN_BYTES: number;
export const MAX_README: number;
export function scanItem(input: { entry: RegistryEntry; item: ScanItem; maintainer: Maintainer; communityIds: Set<string>; now?: Date; heleniteVersion?: string | null }): IndexEntry;

export function parseRange(range: unknown): { form: 'exact' | 'from' | 'caret'; min: number[]; below?: number[] } | null;
export function rangeOf(manifest: unknown): string | null;
export function inRange(version: unknown, range: unknown): boolean | null;
export function heleniteSignal(range: string | null, current: unknown): HeleniteSignal;

export const LOCKFILES: string[];
export function lockedPackages(name: string, text: string, importer?: string): { name: string; version: string }[];

export type ProjectKind = 'plugin' | 'app' | 'theme' | 'code';
export interface Release {
  files: { name: string; path: string }[];
  /** The folder they were built into, '' for the project's own. */
  root: string;
  /** False when there is source and nothing built from it. */
  built: boolean;
}
export interface Manifest {
  id?: string;
  name?: string;
  version?: string;
  description?: string;
  author?: string;
}
export interface Project {
  kind: ProjectKind;
  release: Release;
  manifest: Manifest;
  files: ScanFile[];
  license: string | null;
  tests: boolean;
  hasSource: boolean;
}
export interface ListingValues {
  repo?: string;
  author?: string;
  category?: string;
  screenshots?: string[];
}
export function projectKind(paths: string[]): ProjectKind;
export function releaseFiles(paths: string[], kind: ProjectKind): Release;
export function readProject(input: { paths: string[]; read: (path: string) => Promise<string>; license?: string | null }): Promise<Project>;
export function manifestOf(kind: ProjectKind, text: string | null): Manifest;
export function themeId(name: string): string;
export function listedByFolder(folder: string): boolean;
export function formErrors(values: ListingValues, options?: { inRepo?: boolean }): Partial<Record<keyof ListingValues, string>>;
export function buildEntry(input: { project: Project; folder: string; values?: ListingValues; inRepo?: string | null }): RegistryEntry;
export function mergeEntry(listed: RegistryEntry, changes?: ListingValues): RegistryEntry;
export function scanProject(input: { project: Project; entry: RegistryEntry; communityIds?: Set<string> }): IndexEntry;
export function compareVersions(a: string, b: string): -1 | 0 | 1;
