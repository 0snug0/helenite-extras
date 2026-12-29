// A folder space: the tree under one folder, without what the Files pane hides (core-file-explorer/src/tree.ts in the app).
import type { Item, Page } from './page';

export interface Node {
  path: string;
  name: string;
  /** Only a folder has them. */
  children?: Node[];
  extension?: string;
  basename?: string;
}

export interface TreeHost {
  exists(path: string): boolean;
  frontmatter(path: string): Record<string, unknown> | undefined;
  /** The Files pane's own setting. */
  showQuestions: boolean;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Folders whose name starts with a dot, and what is in them. */
export const isHidden = (path: string): boolean => path.split('/').some((part) => part.startsWith('.'));

/** A chat's question files, `Chats/<chat>/…` beside `Chats/<chat>.md`, which the Files pane hides by default. */
function isQuestion(node: Node, host: TreeHost): boolean {
  const chat = (node.children ? /^Chats\/([^/]+)$/ : /^Chats\/([^/]+)\/.+/).exec(node.path)?.[1];
  return (!!chat && host.exists(`Chats/${chat}.md`)) || (!node.children && host.frontmatter(node.path)?.helenite === 'ask');
}

export const isShown = (node: Node, host: TreeHost): boolean => !isHidden(node.path) && (host.showQuestions || !isQuestion(node, host));

/** Folders first, then files, each by name. */
export const inOrder = (nodes: readonly Node[]): Node[] => [...nodes].sort((a, b) => Number(!a.children) - Number(!b.children) || collator.compare(a.name, b.name));

/** A session note is called by its title, as in the Files pane. */
export function noteName(node: Pick<Node, 'path' | 'name' | 'basename'>, frontmatter: Record<string, unknown> | undefined): string {
  const title = node.path.startsWith('Chats/') ? frontmatter?.title : undefined;
  return typeof title === 'string' && title.trim() ? title.trim() : (node.basename ?? node.name);
}

function fileItem(node: Node, depth: number, host: TreeHost): Item {
  const note = node.extension === 'md';
  return { key: node.path, type: 'file', depth, title: note ? noteName(node, host.frontmatter(node.path)) : node.name, ...(note || !node.extension ? {} : { tag: node.extension }) };
}

export function treePage(folder: Node, open: ReadonlySet<string>, host: TreeHost): Page {
  const items: Item[] = [];
  const walk = (parent: Node, depth: number): void => {
    for (const node of inOrder((parent.children ?? []).filter((n) => isShown(n, host)))) {
      if (!node.children) {
        items.push(fileItem(node, depth, host));
        continue;
      }
      const isOpen = open.has(node.path);
      items.push({ key: node.path, type: 'folder', depth, title: node.name, open: isOpen, icon: isOpen ? 'folder-open' : 'folder', iconLabel: isOpen ? 'Open folder' : 'Folder' });
      if (isOpen) walk(node, depth + 1);
    }
  };
  walk(folder, 0);
  return { items, canAdd: true, empty: `No notes in ${folder.name} yet. Add one with +.` };
}
