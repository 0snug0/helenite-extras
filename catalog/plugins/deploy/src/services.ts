// What a provider may need from the app around it, so that tests can stand in for it.
import type { App } from 'obsidian';
import { ask, type Ask } from './http';

export interface StoredAccount {
  id: string;
  label: string;
  identity: string;
}

export interface Accounts {
  /** The accounts of a type this project may use. Null: the type is not there, as its plugin is not on for all projects. */
  list(type: string): Promise<StoredAccount[] | null>;
  call(account: string, method: string, args?: unknown): Promise<unknown>;
}

export interface Services {
  accounts: Accounts;
  ask: Ask;
  sleep(ms: number): Promise<void>;
}

export function appServices(app: App): Services {
  const accounts = () => (app as any).accounts;
  return {
    ask,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    accounts: {
      async list(type) {
        const types: { provider: string; loaded: boolean }[] = (await accounts()?.types?.()) ?? [];
        if (!types.some((t) => t.provider === type && t.loaded)) return null;
        const all: (StoredAccount & { provider: string })[] = (await accounts().builtinApi()?.forThisVault?.()) ?? [];
        return all.filter((a) => a.provider === type);
      },
      call: (account, method, args) => accounts().call({ account, method, args }),
    },
  };
}
