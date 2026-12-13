// Hard-coded secrets: only formats a provider gives its keys, so a finding is very likely real. No Node or DOM calls.
const PATTERNS = [
  ['AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ['Slack token', /\bxox[abprs]-(?:\d+-){2,}[A-Za-z0-9-]{10,}\b/],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{40,}/],
  ['OpenAI API key', /\bsk-(?:proj-|svcacct-)[A-Za-z0-9_-]{40,}|\bsk-[A-Za-z0-9]{48}\b/],
  ['Stripe secret key', /\b(?:sk|rk)_live_[A-Za-z0-9]{24,}\b/],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/],
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY(?: BLOCK)?-----\r?\n?[A-Za-z0-9+/=\r\n]{64,}/],
];

/** The kinds of secret in a text. The secret itself is never returned, so a report cannot repeat it. */
export const findSecrets = (text) => PATTERNS.filter(([, re]) => re.test(text)).map(([kind]) => kind);
