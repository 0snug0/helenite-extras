import { afterEach, describe, expect, it } from "vitest";
import { designSystemCss } from "./ds-css";
import { chat } from "../src";

const host = () => document.body.appendChild(document.createElement("div"));
const css = designSystemCss();

afterEach(() => {
  document.body.innerHTML = "";
});

describe("chat", () => {
  it("draws messages on two sides: a name and avatar on the start side, none on the end side", () => {
    const c = chat(host());
    expect([...c.el.classList]).toEqual(["hel-chat"]);
    const them = c.message({ author: "Session 7cd13873", icon: "bot", meta: "5:40 AM" });
    const me = c.message({ side: "end", meta: "6:31 AM" });
    expect(them.el.classList.contains("is-start")).toBe(true);
    expect(them.el.querySelector(".hel-avatar.hel-chat-avatar")!.getAttribute("data-icon")).toBe("bot");
    expect(them.head.querySelector(".hel-chat-author")!.textContent).toBe("Session 7cd13873");
    expect(them.head.querySelector(".hel-chat-meta")!.textContent).toBe("5:40 AM");
    expect(me.el.classList.contains("is-end")).toBe(true);
    expect(me.el.querySelector(".hel-avatar")).toBeNull();
    expect(me.head.childElementCount).toBe(0);
    expect(me.foot.textContent).toBe("6:31 AM");
    expect(them.body.classList.contains("hel-chat-bubble")).toBe(true);
  });

  it("a grouped message keeps the avatar's room but shows no name", () => {
    const m = chat(host()).message({ author: "Session a", icon: "bot", grouped: true });
    expect(m.el.classList.contains("is-grouped")).toBe(true);
    expect(m.head.childElementCount).toBe(0);
    expect(m.el.querySelector(".hel-chat-avatar")!.hasAttribute("data-icon")).toBe(false);
  });

  it("a quote goes above the bubble and calls back when clicked", () => {
    const m = chat(host()).message({});
    let went = 0;
    const q = m.quote("Session a: the design", () => went++);
    expect(q.nextElementSibling).toBe(m.body);
    expect(q.tagName).toBe("BUTTON");
    q.click();
    expect(went).toBe(1);
    expect(m.quote("plain").tagName).toBe("DIV");
  });

  it("system lines, a warning with its icon, and a divider", () => {
    const c = chat(host());
    const s = c.system("Moved to Ready");
    const w = c.system("The session ended", { tone: "warning" });
    const d = c.divider("Session b took over");
    expect(s.classList.contains("is-warning")).toBe(false);
    expect(s.querySelector(".hel-chat-system-icon")).toBeNull();
    expect(w.classList.contains("is-warning")).toBe(true);
    expect(w.querySelector(".hel-chat-system-icon")!.getAttribute("data-icon")).toBe("triangle-alert");
    expect(d.getAttribute("role")).toBe("separator");
    expect(d.textContent).toBe("Session b took over");
  });

  it("a fold starts closed, opens from its button and holds a chat of its own", () => {
    const seen: boolean[] = [];
    const f = chat(host()).fold({ summary: "Started session a · Moved to Doing", more: "3 more", onToggle: (o) => seen.push(o) });
    expect(f.el.querySelector(".hel-chat-system-text")!.textContent).toBe("Started session a · Moved to Doing");
    expect(f.toggle.textContent).toBe("3 more");
    expect(f.body.el.hidden).toBe(true);
    expect(f.toggle.getAttribute("aria-expanded")).toBe("false");
    expect(f.toggle.getAttribute("aria-controls")).toBe(f.body.el.id);
    f.body.system("Preparing");
    f.toggle.click();
    expect(f.isOpen()).toBe(true);
    expect(f.body.el.hidden).toBe(false);
    expect(seen).toEqual([true]);
    f.setOpen(false);
    expect(f.body.el.hidden).toBe(true);
    expect(chat(host()).fold({ summary: "5 progress notes", open: true }).toggle.textContent).toBe("5 progress notes");
  });

  it("flat: everyone has a face, a name and a time, the reader too, and the role only when given", () => {
    const c = chat(host(), { look: "flat" });
    expect([...c.el.classList]).toEqual(["hel-chat", "is-flat"]);
    const them = c.message({ author: "Marcus", role: "Engineer", face: { text: "Marcus", color: "blue" }, meta: "9:31 AM" });
    const me = c.message({ side: "end", author: "You", face: { text: "You" }, meta: "9:40 AM" });
    const face = them.el.querySelector(".hel-chat-avatar")!;
    expect([...face.classList]).toEqual(["hel-avatar", "is-medium", "is-blue", "hel-chat-avatar"]);
    expect(face.textContent).toBe("M");
    expect(face.getAttribute("aria-hidden")).toBe("true"); // the name is beside it
    expect(face.hasAttribute("title")).toBe(false);
    expect([...them.head.children].map((e) => e.textContent)).toEqual(["Marcus", "Engineer", "9:31 AM"]);
    expect([...me.head.children].map((e) => e.textContent)).toEqual(["You", "9:40 AM"]);
    expect(me.el.querySelector(".hel-chat-avatar")!.textContent).toBe("Y");
    expect(me.foot.childElementCount).toBe(0);
  });

  it("a face replaces the icon in bubbles too, and a grouped message shows neither", () => {
    const c = chat(host());
    const m = c.message({ author: "Designer", icon: "bot", face: { text: "Designer" } });
    expect(m.el.querySelector(".hel-chat-avatar.is-small")!.textContent).toBe("D");
    expect(c.message({ face: { text: "Designer" }, grouped: true }).el.querySelector(".hel-chat-avatar")!.textContent).toBe("");
  });

  it("a fold under a message is its last line and opens on its own", () => {
    const m = chat(host(), { look: "flat" }).message({ author: "Engineer" });
    const f = m.fold({ summary: "Edited 3 files · 6m" });
    expect(m.body.parentElement!.lastElementChild).toBe(f.el);
    f.body.system("Edited map.ts");
    f.toggle.click();
    expect(f.body.el.hidden).toBe(false);
  });

  it("reactions: one that can be pressed is a button, one that is only shown is not, and each call replaces the row", () => {
    const m = chat(host(), { look: "flat" }).message({ author: "Engineer" });
    let pressed = 0;
    const draw = (mine: boolean) => m.reactions([
      { emoji: "👍", count: 1, mine, label: "You", onClick: () => { pressed++; draw(!mine); } },
      { emoji: "👀", label: "The engineer has read it" },
    ]);
    draw(true);
    const row = () => [...m.el.querySelectorAll<HTMLElement>(".hel-chat-reactions > *")];
    expect(row().map((e) => [e.tagName, e.textContent, e.title])).toEqual([["BUTTON", "👍1", "You"], ["SPAN", "👀", "The engineer has read it"]]);
    expect(row()[0]!.getAttribute("aria-pressed")).toBe("true");
    row()[0]!.focus();
    row()[0]!.click();
    expect(pressed).toBe(1);
    expect(row()[0]!.getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(row()[0]); // drawn again, the focus stays
    m.reactions([]);
    expect(m.el.querySelector(".hel-chat-reactions")).toBeNull();
  });

  it("replies: the last line, under the work and the reactions, whichever came first", () => {
    const m = chat(host(), { look: "flat" }).message({ author: "Designer" });
    let opened = 0;
    m.replies({ count: 1, onClick: () => {} });
    m.replies({ count: 2, face: { text: "Designer", color: "purple" }, onClick: () => opened++ });
    m.reactions([{ emoji: "🎉", label: "You" }]);
    m.fold({ summary: "Edited 3 files" });
    const under = [...m.body.parentElement!.children].slice(-3).map((e) => e.classList[0]);
    expect(under).toEqual(["hel-chat-fold", "hel-chat-reactions", "hel-chat-replies"]);
    const line = m.el.querySelector<HTMLButtonElement>(".hel-chat-replies")!;
    expect(line.textContent).toBe("D2 replies");
    line.click();
    expect(opened).toBe(1);
    m.replies(null);
    expect(m.el.querySelector(".hel-chat-replies")).toBeNull();
  });

  it("is styled from tokens only", () => {
    const rules = css.split("\n").filter((l) => /^\.hel-chat|^button\.hel-chat|^@(container|media).*hel-chat/.test(l));
    expect(rules.length).toBeGreaterThan(10);
    for (const r of rules) expect(r).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
    expect(css).toContain(".hel-chat-message.is-end { align-self: flex-end;");
  });
});
