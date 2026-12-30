// What Helenite does for a move, on this Mac: docs/dev/app-database-hosts.md, "What Helenite offers Deploy".

export type HostId = 'cloudflare' | 'supabase';
export interface Backup { name: string; size: number; at: string }
export type Where =
  | { at: 'here'; backup: Backup | null }
  | { at: 'hosted'; host: HostId; address: string; name: string; state: 'ready' | 'offline' | 'paused' | 'needs-code' | 'moved'; owner: boolean; copied: string | null; backup: Backup | null };
export interface Info { size: number; tables: { name: string; rows: number }[]; migration: number }
export type Target = { at: 'here' } | { at: 'hosted'; host: HostId; address: string; name: string; key: string; owner: true };

export interface Ops {
  where: { arg: undefined; value: Where };
  info: { arg: undefined; value: Info };
  hold: { arg: { id: string; seconds: number }; value: unknown };
  exportTo: { arg: { path: string }; value: { rows: number } };
  stage: { arg: { from: string }; value: { rows: number } };
  stagedExport: { arg: { path: string }; value: { rows: number } };
  switch: { arg: { hold: string; to: Target }; value: { closed: boolean } };
  unstage: { arg: undefined; value: unknown };
  join: { arg: { code: string }; value: { name: string } };
  dropBackup: { arg: undefined; value: unknown };
}
export type AppDatabase = <K extends keyof Ops>(op: K, arg?: Ops[K]['arg']) => Promise<Ops[K]['value']>;

/** Null in a Helenite that has no databases for apps. One that has them but cannot move them refuses `where`. */
export function appDatabase(id: string): AppDatabase | null {
  return (globalThis as any).window?.helenite?.apps?.database?.(id) ?? null;
}
