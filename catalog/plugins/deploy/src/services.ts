// What a provider may need from the app around it, so that tests can stand in for it.
import type { App } from 'obsidian';
import { ask, post, type Ask, type Post } from './http';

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
  post: Post;
  sleep(ms: number): Promise<void>;
}

export function appServices(app: App): Services {
  const accounts = () => (app as any).accounts;
  return {
    ask,
    post,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    accounts: {
      async list(type) {
        const types: { provider: string; loaded: boolean }[] = (await accounts()?.types?.()) ?? [];
        if (!types.some((t) => t.provider === type && t.loaded)) return null;
        // An older Helenite has no list of plugin accounts.
        return (await accounts().list?.(type)) ?? [];
      },
      call: (account, method, args) => accounts().call({ account, method, args }),
    },
  };
}
