/** Draws `text` as rendered markdown into `parent` (headings, lists, tables, code, links, task lists). */
export type Markdown = (parent: HTMLElement, text: string) => void;
