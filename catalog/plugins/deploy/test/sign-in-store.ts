// The settings for all projects and the keychain, in memory.
import type { SignInStore } from '../src/sign-in';

export const signInStore = (start: object | undefined = undefined): SignInStore & { data: any; secrets: Map<string, string> } => {
  const secrets = new Map<string, string>();
  const store = {
    data: start as any,
    secrets,
    read: async () => structuredClone(store.data),
    write: async (c: object) => void (store.data = structuredClone(c)),
    secret: { lasting: true, get: async (id: string) => secrets.get(id) ?? null, set: async (id: string, s: string) => void secrets.set(id, s) },
  };
  return store;
};
