import { describe, expect, it, vi } from 'vitest';
import { appServices } from '../src/services';

const TOKEN = { id: 'a1', label: 'Cloudflare', identity: 'acct' };
const app = (over: object) => ({ accounts: { types: async () => [{ provider: 'deploy:cloudflare', loaded: true }], ...over } });

describe('the accounts Deploy lists', () => {
  it('asks Helenite for the accounts of its type, not the built-in listing that leaves plugin accounts out', async () => {
    const list = vi.fn(async () => [TOKEN]);
    const services = appServices(app({ list, builtinApi: () => ({ forThisVault: async () => [] }) }) as never);
    expect(await services.accounts.list('deploy:cloudflare')).toEqual([TOKEN]);
    expect(list).toHaveBeenCalledWith('deploy:cloudflare');
  });

  it('is null when the type is not there, and empty on a Helenite without the list', async () => {
    expect(await appServices(app({}) as never).accounts.list('deploy:other')).toBeNull();
    expect(await appServices(app({}) as never).accounts.list('deploy:cloudflare')).toEqual([]);
  });
});
