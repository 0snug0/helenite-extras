// The calls the store makes: pull requests through the GitHub account (pulls.ts) and the commit history through git (git.ts).
import type { ApiContext } from './pulls';

export * from './git';
export * from './pulls';
/** What every call needs: the repository folder, the GitHub account and the repository. */
export type GhContext = ApiContext;
