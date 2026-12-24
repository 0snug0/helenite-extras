import { beforeEach, describe, expect, it, vi } from 'vitest';
import FileMenuPlugin from '../src/main';
import { TFile, TFolder, TextFileView, notices, type TAbstractFile } from './obsidian';

const copied: string[] = [];
const log: string[] = [];

function setup(files: string[], extra: Record<string, unknown> = {}) {
  let listener!: (menu: unknown, file: TAbstractFile) => void;
  const view = new TextFileView();
  const taken = new Set(files);
  const app = {
    ...extra,
    workspace: {
      on: (_: string, fn: typeof listener) => (listener = fn),
      getActiveFile: () => view.file,
      getLeavesOfType: () => [{ view }],
      getLeaf: () => ({ openFile: async (f: TFile) => void log.push(`open ${f.path}`) }),
    },
    fileManager: { generateMarkdownLink: (f: TFile) => `[[${f.name.replace(/\.md$/, '')}]]` },
    vault: {
      adapter: { getFullPath: (p: string) => (p === '/' ? '/Users/a b/V' : `/Users/a b/V/${p}`) },
      getAvailablePath: (base: string, ext: string) => {
        const dot = ext ? `.${ext}` : '';
        let path = base + dot;
        for (let i = 1; taken.has(path); i++) path = `${base} ${i}${dot}`;
        return path;
      },
      copy: async (f: TFile, to: string) => {
        log.push(`copy ${f.path} -> ${to}`);
        taken.add(to);
        return new TFile(to);
      },
    },
  };
  const plugin = new (FileMenuPlugin as any)(app);
  plugin.onload();
  const menu = (file: TAbstractFile) => {
    const items: { title: string; section: string; run(): void }[] = [];
    listener(
      {
        addItem: (build: (i: unknown) => void) => {
          const item: any = { setTitle: (t: string) => ((item.title = t), item), setIcon: () => item, setSection: (s: string) => ((item.section = s), item), onClick: (f: () => void) => ((item.run = f), item) };
          build(item);
          items.push(item);
        },
      },
      file,
    );
    return items;
  };
  const run = async (file: TAbstractFile, title: string) => {
    menu(file).find((i) => i.title === title)!.run();
    await new Promise((r) => setTimeout(r));
  };
  return { plugin, menu, run, view };
}

const desktop = { showInFolder: (p: string) => log.push(`finder ${p}`), openWithDefaultApp: (p: string) => log.push(`open-app ${p}`) };

beforeEach(() => {
  copied.length = log.length = notices.length = 0;
  vi.stubGlobal('navigator', { clipboard: { writeText: async (t: string) => void copied.push(t) } });
});

describe('file menu', () => {
  it('copies a path, a full path and a link, with spaces and accents, and says so', async () => {
    const { run } = setup([], desktop);
    const note = new TFile('Projets été/Mon plan é.md');
    for (const title of ['Copy path', 'Copy full path', 'Copy link']) await run(note, title);
    expect(copied).toEqual(['Projets été/Mon plan é.md', '/Users/a b/V/Projets été/Mon plan é.md', '[[Mon plan é]]']);
    expect(notices).toEqual(copied.map((t) => `Copied ${t}`));
  });

  it('puts every line in the system section', () => {
    const { menu } = setup([], desktop);
    expect(menu(new TFolder('A')).map((i) => i.section)).toEqual(['system', 'system', 'system']);
  });

  it('duplicates, saves typing first, and numbers a second copy', async () => {
    const { run, view } = setup(['Plan.md'], desktop);
    const note = new TFile('Plan.md');
    view.file = note;
    view.save = async () => void log.push('save');
    await run(note, 'Duplicate');
    await run(note, 'Duplicate');
    expect(log).toEqual(['save', 'copy Plan.md -> Plan 1.md', 'open Plan 1.md', 'save', 'copy Plan.md -> Plan 2.md', 'open Plan 2.md']);
  });

  it('duplicates a file with no extension', async () => {
    const { run } = setup(['bin/run'], desktop);
    await run(new TFile('bin/run'), 'Duplicate');
    expect(log).toContain('copy bin/run -> bin/run 1');
  });

  it('shows in Finder and opens in the default app, and leaves out what the app lacks', async () => {
    const { run } = setup([], desktop);
    await run(new TFile('a.pdf'), 'Show in Finder');
    await run(new TFile('a.pdf'), 'Open in default app');
    expect(log).toEqual(['finder a.pdf', 'open-app a.pdf']);
    expect(setup([]).menu(new TFile('a.pdf')).map((i) => i.title)).toEqual(['Duplicate', 'Copy path', 'Copy full path']);
  });

  it('offers the commands only for a note', () => {
    const { plugin, view } = setup([], desktop);
    expect(plugin.commands.map((c: any) => c.id)).toEqual(['copy-path', 'copy-full-path', 'copy-link', 'duplicate']);
    expect(plugin.commands[0].checkCallback(true)).toBe(false);
    view.file = new TFile('a.pdf');
    expect(plugin.commands[0].checkCallback(true)).toBe(false);
    view.file = new TFile('a.md');
    expect(plugin.commands[0].checkCallback(true)).toBe(true);
  });
});
