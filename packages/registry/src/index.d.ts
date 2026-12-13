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
  tests?: boolean;
  /** Whether there is source to read, so minified code can be compared with it. */
  hasSource?: boolean;
  dependencies?: Health['dependencies'];
  /** Findings the reader made, such as a repository with no release. */
  problems?: Finding[];
  /** Nothing could be read: only `problems` is reported about the files. */
  unreadable?: boolean;
}

export const MAX_FILE_BYTES: number;
export const WARN_BYTES: number;
export function scanItem(input: { entry: RegistryEntry; item: ScanItem; maintainer: Maintainer; communityIds: Set<string>; now?: Date }): IndexEntry;

export const LOCKFILES: string[];
export function lockedPackages(name: string, text: string, importer?: string): { name: string; version: string }[];
