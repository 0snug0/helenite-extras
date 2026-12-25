import { readFileSync } from "node:fs";
import { designSystemCss } from "./ds-css";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { composer, type ComposerField } from "../src";

const css = designSystemCss();
const styling = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
const host = () => document.body.appendChild(document.createElement("div"));
const tick = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Finesse composer attachments", () => {
  it("has no attach button and a hidden chip row by default", () => {
    const c = composer(host(), { onSubmit: () => {} });
    expect(c.el.querySelector(".hel-composer-attach")).toBeNull();
    expect(c.el.classList.contains("has-attach")).toBe(false);
    expect(c.el.querySelector<HTMLElement>(".hel-composer-attachments")!.hidden).toBe(true);
  });

  // The has-attach grid places its cells in DOM order: auto (attach), 1fr (box), auto (send).
  it("puts the attach button before the box, so the box takes the wide column", () => {
    const cells = (c: ReturnType<typeof composer>) => [...c.el.children].filter((n) => !n.matches(".hel-composer-attachments, .hel-composer-hint, .hel-composer-menu"));
    const options = { onSubmit: () => {}, onAttach: () => {}, hint: "Enter sends", slashCommands: () => [] };
    for (const c of [composer(host(), options), composer(host(), { ...options, createInput: editorInput })]) {
      const [attach, box, send, ...rest] = cells(c);
      expect(attach.matches(".hel-composer-attach")).toBe(true);
      expect(box.contains(c.input)).toBe(true);
      expect(send.matches(".hel-composer-send")).toBe(true);
      expect(rest).toEqual([]);
    }
  });

  it("onAttach adds the picked files as chips; remove drops one; submit sends them and clears", async () => {
    const onSubmit = vi.fn();
    const c = composer(host(), { onSubmit, onAttach: async () => [{ name: "a.md", data: 1 }, { name: "b.png", icon: "image" }] });
    const attach = c.el.querySelector<HTMLElement>(".hel-composer-attach")!;
    expect(attach.getAttribute("aria-label")).toBe("Attach");
    expect(c.el.classList.contains("has-attach")).toBe(true);
    attach.click();
    await tick();
    const chips = c.el.querySelector<HTMLElement>(".hel-composer-attachments")!;
    expect(chips.hidden).toBe(false);
    expect([...chips.querySelectorAll(".hel-composer-attachment-name")].map((n) => n.textContent)).toEqual(["a.md", "b.png"]);
    c.el.querySelectorAll<HTMLElement>(".hel-composer-attachment-remove")[1].click();
    expect(c.attachments().map((a) => a.name)).toEqual(["a.md"]);
    c.input.value = "hi";
    c.el.querySelector<HTMLElement>(".hel-composer-send")!.click();
    expect(onSubmit).toHaveBeenCalledWith("hi", [{ name: "a.md", data: 1 }]);
    expect(c.attachments()).toEqual([]);
    expect(chips.hidden).toBe(true);
    expect(chips.querySelector(".hel-composer-attachment")).toBeNull();
  });

  it("an attachment alone is enough to send; a failed submit keeps the chips", () => {
    const onSubmit = vi.fn(() => false);
    const c = composer(host(), { onSubmit });
    c.addAttachment({ name: "x.txt" });
    c.el.querySelector<HTMLElement>(".hel-composer-send")!.click();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(c.attachments()).toHaveLength(1);
    const remove = c.addAttachment({ name: "y.txt" });
    remove();
    expect(c.attachments().map((a) => a.name)).toEqual(["x.txt"]);
  });

  it("a blank box with no attachment is still not sent", () => {
    const onSubmit = vi.fn();
    const c = composer(host(), { onSubmit });
    c.el.querySelector<HTMLElement>(".hel-composer-send")!.click();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("Finesse composer styling", () => {
  it("the stylesheet gives the box the input rings and styles the chips and attach button", () => {
    for (const cls of [".hel-composer-attachments", ".hel-composer-attachment", ".hel-composer-attachment-remove", ".hel-composer-attach", ".hel-composer.has-attach"]) expect(css).toContain(cls);
    expect(css).toContain("textarea.hel-composer-input):focus { outline: none; box-shadow: var(--hel-ring-focus); }");
  });

  it("the composer rules use tokens only, so light and dark follow the theme", () => {
    const rules = css.split("\n").filter((l) => /^(\.hel-composer|:where\(textarea\.hel-composer)/.test(l)).join("\n");
    expect(rules.length).toBeGreaterThan(0);
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
  });

  it("STYLING.md has a row for each new class", () => {
    for (const name of ["`hel-composer-attach`", "`hel-composer-attachments`", "`hel-composer-attachment`"]) expect(styling).toContain(`| ${name} |`);
  });
});

/** A textarea-shaped contenteditable inside a wrapper, the shape an editor has. */
const editorInput = (parent: HTMLElement) => {
  const wrap = parent.appendChild(document.createElement("div"));
  wrap.className = "my-editor";
  const field = wrap.appendChild(document.createElement("div")) as unknown as ComposerField;
  field.setAttribute("contenteditable", "true");
  field.tabIndex = 0;
  Object.defineProperties(field, { value: { value: "", writable: true }, readOnly: { value: false, writable: true }, selectionStart: { value: 0 } });
  field.setSelectionRange = () => {};
  return field;
};

describe("composer around a custom input", () => {
  it("marks the element createInput added as the host, with the rows for its height", () => {
    const c = composer(host(), { rows: 5, createInput: editorInput, onSubmit: () => {} });
    const box = c.el.querySelector<HTMLElement>(":scope > .my-editor")!;
    expect(box.classList.contains("hel-composer-host")).toBe(true);
    expect(box.style.getPropertyValue("--hel-composer-rows")).toBe("5");
    // The input is the editor's own: an editor rewrites its classes, so the composer puts none there.
    expect(c.input.className).toBe("");
  });

  it("defaults to 3 rows, and a field added without a wrapper is its own host", () => {
    const bare = (p: HTMLElement) => {
      const f = editorInput(p);
      p.querySelector(".my-editor")!.remove();
      return p.appendChild(f) as ComposerField;
    };
    const c = composer(host(), { createInput: bare, onSubmit: () => {} });
    expect(c.input.classList.contains("hel-composer-host")).toBe(true);
    expect(c.input.style.getPropertyValue("--hel-composer-rows")).toBe("3");
  });

  it("the plain textarea has no host", () => {
    expect(composer(host(), { onSubmit: () => {} }).el.querySelector(".hel-composer-host")).toBeNull();
  });

  it("a press on the box's padding focuses the input, as it does on a textarea; a press inside or on the scrollbar is left alone", () => {
    const c = composer(host(), { createInput: editorInput, onSubmit: () => {} });
    const box = c.el.querySelector<HTMLElement>(".hel-composer-host")!;
    Object.defineProperties(box, { clientWidth: { value: 300 }, clientHeight: { value: 80 } });
    const press = (target: HTMLElement, offsetX = 4, offsetY = 4) => {
      const e = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      Object.defineProperties(e, { offsetX: { value: offsetX }, offsetY: { value: offsetY } });
      target.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(press(c.input)).toBe(false);
    expect(press(box, 305)).toBe(false);
    expect(press(box, 4, 85)).toBe(false);
    expect(press(box)).toBe(true);
    expect(document.activeElement).toBe(c.input);
  });

  const H = ".hel-composer > .hel-composer-host";
  // A host rule's list also names ui.markdownField's box, after the host.
  const rule = (selector: string) => css.split("\n").find((l) => l.startsWith(`${selector} {`) || l.startsWith(`${selector}, .markdown-source-view`)) ?? "";

  it("gives the host the textarea's box, rings and a height from rows up to a scrolling maximum", () => {
    const parts = [
      "background-color: var(--background-modifier-form-field)",
      "box-shadow: var(--input-shadow)",
      "border-radius: var(--input-radius)",
      "font-size: var(--font-ui-small)",
      "height: auto",
      "min-height: calc(var(--hel-composer-rows, 3) * 1.5em",
      "max-height: var(--hel-composer-max-height, 320px)",
      "overflow-y: auto",
      // A field that is its own host would otherwise keep the browser's focus outline inside the ring.
      "outline: none",
    ];
    for (const part of parts) expect(rule(H)).toContain(part);
    expect(rule(`${H}:hover:not(:focus-within)`)).toContain("box-shadow: var(--input-shadow-hover)");
    expect(rule(`${H}:focus-within`)).toContain("box-shadow: var(--hel-ring-focus)");
  });

  it("resets the editor's own box and styles its text, caret, selection and thumbnails", () => {
    const rules = css.split("\n").filter((l) => l.startsWith(H)).join("\n");
    for (const cls of [".cm-editor", ".cm-scroller", ".cm-sizer", ".cm-contentContainer", ".cm-content", ".cm-line", ".cm-activeLine", ".cm-placeholder", ".cm-cursor", ".cm-dropCursor", ".cm-selectionBackground", ".image-embed img"]) expect(rules).toContain(cls);
    expect(rules).toContain("max-height: var(--hel-composer-thumb-size, 52px)");
  });

  it("lets the editor grow with its text, up to the host's maximum", () => {
    expect(css.split("\n")).toContain(`${H} .cm-editor, .markdown-source-view.hel-markdown-field .cm-editor { flex: 1 0 auto; }`);
  });

  it("a textarea or input inside a wrapper gives up its own box too", () => {
    const own = css.split("\n").find((l) => l.startsWith(`${H} > :is(textarea, input), `)) ?? "";
    for (const part of ["border: 0", "background: transparent", "box-shadow: none", "padding: 0", "width: 100%"]) expect(own).toContain(part);
  });

  it("ui.markdownField is drawn as the same box on its own", () => {
    const F = ".markdown-source-view.hel-markdown-field";
    for (const selector of [H, `${H}:hover:not(:focus-within)`, `${H}:focus-within`]) expect(rule(selector)).toContain(selector.replace(H, F));
    expect(styling).toContain("| `hel-markdown-field` |");
  });

  it("STYLING.md has a row for the host", () => {
    expect(styling).toContain("| `hel-composer-host` |");
  });
});

describe("composer card layout", () => {
  it("puts the send button in a footer inside the box and the attach button before it, both after the text", () => {
    const c = composer(host(), { onSubmit: () => {}, onAttach: () => {}, layout: "card", submitIcon: "arrow-up" });
    expect(c.el.classList.contains("is-card")).toBe(true);
    const footer = c.footer!;
    expect(footer.classList.contains("hel-composer-footer")).toBe(true);
    expect(footer.lastElementChild!.matches(".hel-composer-send")).toBe(true);
    const attach = c.el.querySelector(".hel-composer-attach")!;
    expect(attach.parentElement).toBe(c.el);
    expect(attach.nextElementSibling).toBe(footer);
    expect(c.input.compareDocumentPosition(attach) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // The text runs to the card's bottom edge: the buttons float in its corners and only the text's end keeps clear of them.
  it("floats the buttons over the text's bottom corners, with no row of their own", () => {
    expect(css).toMatch(/\.hel-composer\.is-card > \.hel-composer-footer \{ position: absolute; right: [^;]+; bottom: [^;]+; \}/);
    expect(css).toMatch(/\.hel-composer\.is-card > \.hel-composer-attach \{ position: absolute; left: [^;]+; bottom: [^;]+; \}/);
    expect(css).toContain(".hel-composer.is-card > .hel-composer-host .cm-content > .cm-line:last-child { padding-inline-end: calc(var(--hel-composer-footer-width");
    expect(css).toMatch(/\.hel-composer\.is-card > textarea\.hel-composer-input \{ field-sizing: content;[^}]*max-height: var\(--hel-composer-max-height/);
  });

  it("keeps the footer's width in --hel-composer-footer-width as buttons are added", () => {
    const callbacks: (() => void)[] = [];
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { callbacks.push(cb); } observe() {} disconnect() {} });
    try {
      const c = composer(host(), { onSubmit: () => {}, layout: "card", submitIcon: "arrow-up" });
      Object.defineProperty(c.footer!, "offsetWidth", { configurable: true, get: () => 92 });
      callbacks.forEach((cb) => cb());
      expect(c.el.style.getPropertyValue("--hel-composer-footer-width")).toBe("92px");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // A resize observer reports only when the page paints: a window that is not drawn (hidden, or a headless test run)
  // never hears from it, so a button added to the footer is measured at once.
  it("measures the footer when a button is added, without waiting for a resize observer", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    try {
      const c = composer(host(), { onSubmit: () => {}, layout: "card", submitIcon: "arrow-up" });
      Object.defineProperty(c.footer!, "offsetWidth", { configurable: true, get: () => 92 });
      c.footer!.prepend(document.createElement("button"));
      await tick();
      expect(c.el.style.getPropertyValue("--hel-composer-footer-width")).toBe("92px");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("has no footer inline, and the card's look is in the stylesheet and STYLING.md", () => {
    expect(composer(host(), { onSubmit: () => {} }).footer).toBeNull();
    expect(css).toContain(".hel-composer.is-card {");
    expect(css).toContain(".hel-composer-footer {");
    expect(styling).toContain("| `hel-composer-footer` |");
  });
});

describe("composer alternate send", () => {
  const make = (extra: Partial<Parameters<typeof composer>[1]> = {}, result: unknown = undefined) => {
    const onSubmit = vi.fn();
    const other = vi.fn(() => result);
    const c = composer(host(), { onSubmit, submitIcon: "arrow-up", submitOn: "mod-enter", ...extra, alternate: { icon: "arrow-up", label: "Up next", emptyLabel: "Move to Up next", tooltip: "Send and move", onSubmit: other } });
    const send = c.el.querySelector<HTMLButtonElement>(".hel-composer-send")!;
    const type = (v: string) => {
      c.input.value = v;
      c.input.dispatchEvent(new Event("input"));
    };
    const enter = (init: KeyboardEventInit) => c.input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true, ...init }));
    return { c, onSubmit, other, send, alt: c.alternate!, type, enter };
  };

  it("is absent by default, and Send stays a direct child of the box", () => {
    const c = composer(host(), { onSubmit: () => {} });
    expect(c.alternate).toBeNull();
    expect(c.el.querySelector(".hel-composer-actions")).toBeNull();
    expect(c.el.querySelector(".hel-composer-send")!.parentElement).toBe(c.el);
  });

  it("stands after an accented icon Send", () => {
    const { send, alt } = make();
    expect(send.parentElement!.className).toBe("hel-composer-actions");
    expect(send.nextElementSibling).toBe(alt);
    expect(send.classList.contains("is-primary")).toBe(true);
    expect(send.getAttribute("aria-label")).toBe("Send");
  });

  it("goes after Send in a card's footer", () => {
    const { c, send, alt } = make({ layout: "card" });
    expect([...c.footer!.children]).toEqual([send, alt]);
  });

  it("says what a press does: move only while the box is empty", () => {
    const { c, alt, type } = make();
    const icon = alt.querySelector<HTMLElement>(".hel-button-icon")!;
    expect(alt.textContent).toBe("Move to Up next");
    expect(icon.hidden).toBe(true);
    expect(alt.hasAttribute("aria-label")).toBe(false);
    type("hi");
    expect(alt.textContent).toBe("Up next");
    expect(icon.hidden).toBe(false);
    expect(alt.getAttribute("aria-label")).toBe("Send and move");
    c.clear();
    expect(alt.textContent).toBe("Move to Up next");
    // Text put back without an event shows once the box is pointed at or focused.
    c.input.value = "kept";
    c.el.dispatchEvent(new Event("pointerenter"));
    expect(alt.textContent).toBe("Up next");
  });

  it("sends the text its own way and clears, and runs on an empty box too", () => {
    const { c, alt, other, onSubmit, type } = make();
    alt.click();
    expect(other).toHaveBeenCalledWith("");
    type("go");
    alt.click();
    expect(other).toHaveBeenLastCalledWith("go");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(c.input.value).toBe("");
  });

  it("keeps the text when nothing was sent, and is busy with Send until it settles", async () => {
    const { c, alt, send, type } = make({}, Promise.resolve(false));
    type("go");
    alt.click();
    expect(send.disabled).toBe(true);
    expect(alt.disabled).toBe(true);
    await tick();
    expect(c.input.value).toBe("go");
    expect(alt.disabled).toBe(false);
  });

  it("Cmd/Ctrl+click Send and Cmd/Ctrl+Shift+Enter run it; Send and Cmd+Enter only send", () => {
    for (const submitOn of ["enter", "mod-enter"] as const) {
      const { send, other, onSubmit, type, enter } = make({ submitOn });
      type("a");
      send.dispatchEvent(new MouseEvent("click", { metaKey: true }));
      type("b");
      send.dispatchEvent(new MouseEvent("click", { ctrlKey: true }));
      type("c");
      enter({ metaKey: true, shiftKey: true });
      expect(other.mock.calls).toEqual([["a"], ["b"], ["c"]]);
      expect(onSubmit).not.toHaveBeenCalled();
      type("d");
      enter({ metaKey: true });
      type("e");
      send.click();
      expect(onSubmit.mock.calls).toEqual([["d"], ["e"]]);
    }
  });

  it("hidden, the click and the key do what they do without it", () => {
    const { send, alt, other, onSubmit, type, enter } = make();
    alt.hidden = true;
    type("a");
    send.dispatchEvent(new MouseEvent("click", { metaKey: true }));
    type("b");
    enter({ metaKey: true, shiftKey: true });
    expect(other).not.toHaveBeenCalled();
    expect(onSubmit.mock.calls).toEqual([["a"], ["b"]]);
  });

  it("has its rules and STYLING.md rows", () => {
    for (const cls of [".hel-composer-actions", ".hel-composer-alternate[hidden]", "@container (max-width: 480px) { .hel-composer-actions"]) expect(css).toContain(cls);
    for (const name of ["`hel-composer-actions`", "`hel-composer-alternate`"]) expect(styling).toContain(`| ${name} |`);
  });
});
