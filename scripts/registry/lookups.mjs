// The two lists the checks ask about: Obsidian's community plugin ids, and osv.dev's known vulnerabilities.
const COMMUNITY = 'https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json';
const OSV = 'https://api.osv.dev/v1/querybatch';
const BATCH = 1000;

/** Throws when the list cannot be read: without it a shadowing plugin would pass. */
export async function communityIds(fetch) {
  const res = await fetch(COMMUNITY);
  if (!res.ok) throw new Error(`the Obsidian community plugin list answered ${res.status}`);
  return new Set((await res.json()).map((p) => p.id));
}

/** `{ total, vulnerable }` for these packages, or null (not checked) without a lockfile or an answer. */
export async function dependencyHealth(fetch, packages) {
  if (!packages) return null;
  const vulnerable = [];
  try {
    for (let i = 0; i < packages.length; i += BATCH) {
      const batch = packages.slice(i, i + BATCH);
      const res = await fetch(OSV, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ queries: batch.map(({ name, version }) => ({ package: { ecosystem: 'npm', name }, version })) }),
      });
      if (!res.ok) return null;
      const { results } = await res.json();
      batch.forEach((p, n) => results[n]?.vulns?.length && vulnerable.push(`${p.name}@${p.version}`));
    }
  } catch {
    return null;
  }
  return { total: packages.length, vulnerable: vulnerable.sort() };
}
