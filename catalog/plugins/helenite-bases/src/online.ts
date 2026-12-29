// Finds the token for an online base among the accounts Helenite keeps, and talks to Cloudflare through it. The token
// itself stays with Helenite: requests are sent by the account type (accounts.ts).
import type { App } from 'obsidian';
import { Cloud, type Send } from './store/cloudflare';
import { deviceCache, type Cache } from './store/cache';
import { ACCOUNT_TYPE } from './token';

export interface StoredAccount {
  id: string;
  label: string;
  /** Cloudflare's id of the account. */
  identity: string;
}

/** Why there is no way to the rows yet. `off`: the plugin is on in one project only, so its account type is not there. */
export type NoToken = 'off' | 'none' | 'other-account';

export interface Online {
  accounts(): Promise<StoredAccount[] | null>;
  cloud(cloudflareAccount: string): Promise<Cloud | NoToken>;
  cache: Cache;
}

export function online(app: App): Online {
  const api = () => (app as any).accounts;
  const clouds = new Map<string, Cloud>();
  const accounts = async (): Promise<StoredAccount[] | null> => {
    const types: { provider: string; loaded: boolean }[] = (await api()?.types?.()) ?? [];
    if (!types.some((t) => t.provider === ACCOUNT_TYPE && t.loaded)) return null;
    const all: (StoredAccount & { provider: string })[] = (await api().builtinApi()?.forThisVault?.()) ?? [];
    return all.filter((a) => a.provider === ACCOUNT_TYPE);
  };
  return {
    accounts,
    cache: deviceCache,
    async cloud(cloudflareAccount) {
      const all = await accounts();
      if (!all) return 'off';
      const one = all.find((a) => a.identity === cloudflareAccount);
      if (!one) return all.length ? 'other-account' : 'none';
      const send: Send = (r) => api().call({ account: one.id, method: 'request', args: r });
      if (!clouds.has(one.id)) clouds.set(one.id, new Cloud(send));
      return clouds.get(one.id)!;
    },
  };
}
