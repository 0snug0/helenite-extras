// The reports folder. Reads every report, and marks one by rewriting its frontmatter. Nothing here deletes a report.
import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseReport, withFields, type Report } from './report';

const missing = (e: unknown) => (e as { code?: string } | null)?.code === 'ENOENT';

export class ReportStore {
  constructor(readonly dir: string) {}

  /** Newest first. A folder that is not there yet holds no reports. */
  async list(): Promise<Report[]> {
    let names: string[];
    try {
      names = await readdir(this.dir);
    } catch (e) {
      if (missing(e)) return [];
      throw e;
    }
    const read = names.filter((n) => n.endsWith('.md') && !n.startsWith('.')).map(async (name) => {
      const path = join(this.dir, name);
      const id = name.slice(0, -3);
      try {
        return parseReport(id, path, await readFile(path, 'utf8'));
      } catch (e) {
        if (missing(e)) return null;
        return { ...parseReport(id, path, ''), problem: `Could not read the file: ${e instanceof Error ? e.message : String(e)}` };
      }
    });
    return (await Promise.all(read))
      .filter((r): r is Report => r !== null)
      .sort((a, b) => b.created - a.created || b.id.localeCompare(a.id));
  }

  /** Reads the file again first, so a change made meanwhile is kept; written beside it and moved over it. */
  async mark(report: Report, fields: Record<string, string>): Promise<void> {
    const text = withFields(await readFile(report.path, 'utf8'), fields);
    const temp = join(this.dir, `.${report.id}.tmp`);
    await writeFile(temp, text);
    await rename(temp, report.path);
  }
}
