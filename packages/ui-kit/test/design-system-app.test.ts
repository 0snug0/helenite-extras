// The Design System app (Apps/Design System) draws every page and every demo from its committed files alone, the way a
// standalone clone runs it. The Run button imports a blob: module, which needs a real frame, so it is not covered here.
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fakeHost } from "./setup";

const app = resolve(import.meta.dirname, "../../../Apps/Design System");
const load = <T>(file: string): Promise<T> => import(/* @vite-ignore */ `${app}/${file}`) as Promise<T>;
const flush = () => new Promise((r) => setTimeout(r, 0));

interface Section { id: string; title: string; row: boolean; code: string; run: (ui: unknown, el: HTMLElement) => void }
type Kit = Record<string, unknown> & { setBridge(api: unknown): void };
type Mount = (root: HTMLElement, api: unknown) => Promise<() => void>;

// The DOM helpers Helenite's frame adds to elements, as far as the app uses them.
type Info = { cls?: string; text?: string; attr?: Record<string, string> };
const make = (parent: Element, tag: string, o: Info = {}) => {
  const el = parent.appendChild(parent.ownerDocument.createElement(tag));
  if (o.cls) el.className = o.cls;
  if (o.text) el.textContent = o.text;
  for (const [k, v] of Object.entries(o.attr ?? {})) el.setAttribute(k, v);
  return el;
};
Object.assign(HTMLElement.prototype, {
  createEl(this: Element, tag: string, o?: Info) { return make(this, tag, o); },
  createDiv(this: Element, o?: Info) { return make(this, "div", o); },
  createSpan(this: Element, o?: Info) { return make(this, "span", o); },
  empty(this: Element) { this.replaceChildren(); },
  setText(this: Element, text: string) { this.textContent = text; },
});

describe("Design System app", () => {
  it("draws every demo with its own bundled kit", async () => {
    const { SECTIONS } = await load<{ SECTIONS: Section[] }>("sections.js");
    const kit = await load<Kit>("vendor/ui-kit.js");
    kit.setBridge(fakeHost().api);
    for (const s of SECTIONS) {
      const el = document.body.appendChild(document.createElement("div"));
      expect(() => s.run(kit, el), s.id).not.toThrow();
      expect(document.body.querySelectorAll("*").length, s.id).toBeGreaterThan(1);
      document.body.innerHTML = "";
    }
  });

  it("reports each screen to the tab's history, the first replacing it, and draws what Back hands it", async () => {
    const { default: mount } = await load<{ default: Mount }>("view.js");
    const reports: [Record<string, string>, boolean][] = [];
    let navigate: (p: Record<string, string>) => void = () => {};
    const api = {
      ...fakeHost().api,
      view: { params: {}, placement: "tab", onNavigate: (fn: typeof navigate) => { navigate = fn; return () => {}; }, page: (p: Record<string, string>, o: { replace: boolean }) => { reports.push([p, o.replace]); } },
      store: { get: async () => undefined, set: async () => {} },
    };
    const root = document.body.appendChild(document.createElement("div"));
    const unmount = await mount(root, api);
    await flush();
    const click = (text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === text)!.click();
    click("Next");
    click("Tokens");
    click("Components");
    expect(reports).toEqual([
      [{ page: "components", section: "buttons" }, true],
      [{ page: "components", section: "segmented" }, false],
      [{ page: "tokens" }, false],
      [{ page: "components", section: "segmented" }, false],
    ]);
    // Back: the app draws what it is handed and reports exactly that, which the host does not add again.
    reports.length = 0;
    navigate({ page: "components", section: "buttons" });
    expect(root.querySelector('textarea[aria-label="Code for Buttons"]')).not.toBeNull();
    expect(reports).toEqual([[{ page: "components", section: "buttons" }, false]]);
    unmount();
  });

  it("an embed reports nothing", async () => {
    const { default: mount } = await load<{ default: Mount }>("view.js");
    const page = vi.fn();
    const root = document.body.appendChild(document.createElement("div"));
    const unmount = await mount(root, { ...fakeHost().api, view: { params: { section: "tables" }, placement: "embed", page, onNavigate: () => () => {} } });
    await flush();
    expect(page).not.toHaveBeenCalled();
    unmount();
  });

  it("mounts, shows each component its page parameter names, and opens the tokens page", async () => {
    const { SECTIONS } = await load<{ SECTIONS: Section[] }>("sections.js");
    const { default: mount } = await load<{ default: Mount }>("view.js");
    const errors = vi.spyOn(console, "error");
    let navigate: (p: Record<string, string>) => void = () => {};
    const saved = new Map<string, unknown>();
    const api = {
      ...fakeHost().api,
      view: { params: {}, placement: "tab", onNavigate: (fn: typeof navigate) => { navigate = fn; return () => {}; } },
      store: { get: async (k: string) => saved.get(k), set: async (k: string, v: unknown) => { saved.set(k, v); } },
    };
    const root = document.body.appendChild(document.createElement("div"));
    const unmount = await mount(root, api);
    await flush();
    for (const s of SECTIONS) {
      navigate({ page: "components", section: s.id });
      expect(root.querySelector<HTMLTextAreaElement>(`textarea[aria-label="Code for ${s.title}"]`)?.value, s.id).toBe(s.code);
      expect(root.querySelector(".hel-callout.is-danger[role]")?.textContent ?? "", s.id).not.toMatch(/Error:/);
    }
    navigate({ page: "tokens" });
    await flush();
    expect(root.querySelector(".hel-tabs [aria-selected=true]")?.textContent).toBe("Tokens");
    expect(errors).not.toHaveBeenCalled();
    unmount();
    errors.mockRestore();
  });
});
