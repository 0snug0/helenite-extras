// Pull requests through Helenite's GitHub account (`app.accounts.git`). The token stays in the app; nothing runs `gh`.
import type { App } from 'obsidian';
import { currentBranch, remoteRepo, type GitContext } from './git';
import { toPullDetail, toPullSummary, type ApiPr, type ApiPrSummary, type PrState, type PullDetail, type PullSummary } from './parse';

export interface ApiContext extends GitContext {
  app: App;
  /** The account's label or id. Empty uses the only account this vault may use. */
  account: string;
  /** `owner/repo`. Empty reads it from the origin remote. */
  repo: string;
}

interface GitApi {
  prs(o: { account?: string; repo: string; state?: string; limit?: number }): Promise<{ items: ApiPrSummary[] }>;
  pr(o: { account?: string; repo: string; number: number }): Promise<ApiPr>;
}

function api(app: App): GitApi {
  const git = (app as unknown as { accounts?: { git?: GitApi } }).accounts?.git;
  if (!git) throw new Error('Helenite’s GitHub accounts are not available here. Connect a GitHub account in Settings, Accounts.');
  return git;
}

/** A message a person can act on for what the account call threw. */
function explainApi(e: unknown): Error {
  const text = e instanceof Error ? e.message : String(e);
  if (/not allowed|not granted|no account|denied/i.test(text)) return new Error(`${text} Turn the GitHub account on for this project (Settings, Accounts) and check the account in the GitHub settings.`);
  return e instanceof Error ? e : new Error(text);
}

export async function repoOf(c: ApiContext): Promise<string> {
  return c.repo.trim() || remoteRepo(c);
}

const arg = (c: ApiContext) => (c.account.trim() ? { account: c.account.trim() } : {});

export async function listPulls(c: ApiContext, state: PrState, limit: number): Promise<PullSummary[]> {
  try {
    const res = await api(c.app).prs({ ...arg(c), repo: await repoOf(c), state: state === 'merged' ? 'closed' : state, limit: state === 'merged' ? 100 : limit });
    const items = res.items.map(toPullSummary);
    return (state === 'merged' ? items.filter((p) => p.state === 'MERGED') : items).slice(0, limit);
  } catch (e) {
    throw explainApi(e);
  }
}

export async function getPull(c: ApiContext, number: number): Promise<PullDetail> {
  try {
    return toPullDetail(await api(c.app).pr({ ...arg(c), repo: await repoOf(c), number }));
  } catch (e) {
    throw explainApi(e);
  }
}

/** The open pull request of the checked-out branch, or null when it has none. */
export async function currentPull(c: ApiContext): Promise<PullSummary | null> {
  const [branch, pulls] = await Promise.all([currentBranch(c), listPulls(c, 'open', 100)]);
  return pulls.find((p) => p.headRefName === branch) ?? null;
}
