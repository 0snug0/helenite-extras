// The page before the app runs, the same for every provider: the app's name, one line and a button; then the app itself.
import { onlineApi } from './api';
import type { PageConfig, WebConfig, WebDb } from './db';

export function readPage<T extends PageConfig>(): { page: T; root: HTMLElement } {
  return { page: JSON.parse(document.getElementById('deploy-page')!.textContent!), root: document.getElementById('app')! };
}

/** `explain` turns an error of the button's work into a line; an empty one shows nothing. */
export function gate(root: HTMLElement, title: string, explain: (e: any) => string) {
  return (text: string, button?: { text: string; onClick: () => Promise<unknown> }): void => {
    const box = document.createElement('main');
    box.className = 'deploy-gate';
    const head = document.createElement('h1');
    head.textContent = title;
    const line = document.createElement('p');
    line.textContent = text;
    line.setAttribute('role', 'status');
    box.append(head, line);
    if (button) {
      // hel-ignore control: the sign-in page runs outside Helenite, before any part is loaded
      const b = document.createElement('button');
      b.className = 'hel-button mod-cta';
      b.textContent = button.text;
      b.addEventListener('click', () => {
        b.disabled = true;
        button.onClick().catch((e) => {
          b.disabled = false;
          line.textContent = explain(e) || line.textContent;
        });
      });
      box.append(b);
    }
    root.replaceChildren(box);
  };
}

export async function runApp(root: HTMLElement, page: PageConfig, config: WebConfig, db: WebDb): Promise<void> {
  const icons = async (names: string[]) => Object.fromEntries(names.filter((n) => page.icons[n]).map((n) => [n, page.icons[n]]));
  const { default: mount } = await import(new URL(`/${page.entry}`, location.href).href);
  document.title = config.name;
  root.replaceChildren();
  mount(root, onlineApi({ win: window, app: page.app, config, db, icons }));
}
