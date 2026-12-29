// The few classes the stores use, and a project of notes in memory.
import { parseDocument, stringify } from 'yaml';

export class TFile {
  stat = { ctime: 0, mtime: 0, size: 0 };
  constructor(public path: string, public text: string) {}
  get name() { return this.path.split('/').at(-1)!; }
  get extension() { return this.name.split('.').at(-1)!; }
  get basename() { return this.name.replace(/\.[^.]+$/, ''); }
  get parent() {
    const path = this.path.split('/').slice(0, -1).join('/');
    return { path: path || '/', isRoot: () => !path };
  }
}

const FRONT = /^---\n([\s\S]*?)\n?---\n?/;

export function fakeApp(notes: Record<string, string>) {
  const files = new Map(Object.entries(notes).map(([p, t]) => [p, new TFile(p, t)]));
  const trashed: string[] = [];
  const read = (f: TFile) => (FRONT.exec(f.text) ? parseDocument(FRONT.exec(f.text)![1]!).toJS() ?? {} : undefined);
  return {
    files,
    trashed,
    vault: {
      getMarkdownFiles: () => [...files.values()].filter((f) => f.extension === 'md'),
      getAbstractFileByPath: (p: string) => files.get(p) ?? null,
      createFolder: async () => {},
      create: async (p: string, t: string) => {
        const f = new TFile(p, t);
        files.set(p, f);
        return f;
      },
    },
    metadataCache: {
      getFileCache: (f: TFile) => ({ frontmatter: read(f), tags: [...f.text.replace(FRONT, '').matchAll(/(?<=\s|^)#[\w/-]+/g)].map((m) => ({ tag: m[0] })) }),
    },
    fileManager: {
      processFrontMatter: async (f: TFile, fn: (o: any) => void) => {
        const own = read(f) ?? {};
        fn(own);
        f.text = `---\n${stringify(own)}---\n${f.text.replace(FRONT, '')}`;
        f.stat = { ...f.stat, mtime: f.stat.mtime + 1 };
      },
      trashFile: async (f: TFile) => {
        files.delete(f.path);
        trashed.push(f.path);
      },
    },
  };
}

export class Plugin {}
/** The design system draws nothing here. */
export const ui = {};
