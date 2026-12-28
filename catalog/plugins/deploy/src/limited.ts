// AWS and Google accounts that Helenite keeps to chosen projects reach that project's terminals only: a plugin's own
// commands do not see them, and would quietly use whatever other sign-in the computer has. So they are refused.
const NAMES = { aws: 'AWS', gcp: 'Google' } as const;

/** Why this provider cannot be used in this project, or null. */
export async function limitedAccount(provider: keyof typeof NAMES): Promise<string | null> {
  const accounts = (globalThis as { window?: any }).window?.helenite?.accounts;
  // A Helenite without project accounts keeps none to chosen projects.
  if (typeof accounts?.forThisVault !== 'function') return null;
  const all: { provider: string; limited?: boolean }[] = (await accounts.forThisVault()) ?? [];
  // A Helenite that does not say whether an account is limited may mean that it is.
  if (!all.some((a) => a.provider === provider && a.limited !== false)) return null;
  return `This project’s ${NAMES[provider]} account in Helenite is limited to chosen projects. It reaches only terminals, so Deploy cannot use it, and it will not use another sign-in instead.`;
}
