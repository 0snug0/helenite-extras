import { afterEach, describe, expect, it, vi } from "vitest";
import { paneContext, watchPane } from "../src";

afterEach(() => {
  document.body.innerHTML = "";
  delete document.documentElement.dataset.placement;
});

/** A view element inside a dock, with a width the test controls (happy-dom lays nothing out). */
function view(dock: string, width = 800) {
  const host = document.body.appendChild(document.createElement("div"));
  host.className = dock;
  const el = host.appendChild(document.createElement("div"));
  let w = width;
  Object.defineProperty(el, "clientWidth", { get: () => w, configurable: true });
  return { el, host, setWidth: (n: number) => { w = n; } };
}

describe("paneContext", () => {
  it.each([
    ["workspace-split mod-vertical mod-root", "main", null, false],
    ["workspace-split mod-sidedock mod-left-split", "sidebar", "left", true],
    ["workspace-split mod-sidedock mod-right-split", "sidebar", "right", true],
    ["workspace-split mod-bottom-split", "bottom", null, false],
  ])("reads %s", (dock, region, side, compact) => {
    expect(paneContext(view(dock).el)).toEqual({ region, side, compact, width: 800 });
  });

  it("is compact in a narrow main pane, and compactBelow moves or turns off that line", () => {
    const { el } = view("mod-root", 399);
    expect(paneContext(el).compact).toBe(true);
    expect(paneContext(el, { compactBelow: 300 }).compact).toBe(false);
    expect(paneContext(el, { compactBelow: 0 }).compact).toBe(false);
  });

  it("does not call a hidden element narrow, and calls an element outside the workspace main", () => {
    expect(paneContext(view("mod-root", 0).el).compact).toBe(false);
    expect(paneContext(view("somewhere", 900).el).region).toBe("main");
  });

  it.each([["sidebar", "sidebar", true], ["dock", "bottom", false], ["embed", "embed", false], ["tab", "main", false]])(
    "in an app frame reads the placement %s",
    (placement, region, compact) => {
      document.documentElement.dataset.placement = placement;
      expect(paneContext(view("app", 800).el)).toMatchObject({ region, side: null, compact });
    },
  );
});

describe("watchPane", () => {
  it("calls back when the view is moved to another dock, with what it was before", () => {
    const { el } = view("mod-root");
    const seen = vi.fn();
    const watch = watchPane(el, seen);
    watch.refresh();
    expect(seen).not.toHaveBeenCalled();
    view("mod-right-split").host.appendChild(el);
    watch.refresh();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0]![0]).toMatchObject({ region: "sidebar", side: "right", compact: true });
    expect(seen.mock.calls[0]![1]).toMatchObject({ region: "main", compact: false });
    expect(watch.pane.side).toBe("right");
    watch.stop();
  });

  it("calls back when the width crosses the compact line, and not for other widths", () => {
    const v = view("mod-root", 800);
    const seen = vi.fn();
    const watch = watchPane(v.el, seen);
    v.setWidth(600);
    watch.refresh();
    expect(seen).not.toHaveBeenCalled();
    expect(watch.pane.width).toBe(600);
    v.setWidth(320);
    watch.refresh();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(watch.pane.compact).toBe(true);
    watch.stop();
  });

  it("a narrow view goes back to full only a little past the line, so a scrollbar cannot flip it to and fro", () => {
    const v = view("mod-root", 390);
    const seen = vi.fn();
    const watch = watchPane(v.el, seen);
    v.setWidth(405);
    watch.refresh();
    expect(seen).not.toHaveBeenCalled();
    v.setWidth(420);
    watch.refresh();
    expect(watch.pane.compact).toBe(false);
    // Leaving a side panel is not a width change: the line is the plain one.
    view("mod-left-split").host.appendChild(v.el);
    watch.refresh();
    v.setWidth(405);
    view("mod-root").host.appendChild(v.el);
    watch.refresh();
    expect(watch.pane.compact).toBe(false);
    watch.stop();
  });

  it("keeps the last design while hidden or taken out of the page", () => {
    const v = view("mod-root", 320);
    const seen = vi.fn();
    const watch = watchPane(v.el, seen);
    v.setWidth(0);
    watch.refresh();
    v.el.remove();
    watch.refresh();
    expect(seen).not.toHaveBeenCalled();
    expect(watch.pane).toMatchObject({ region: "main", compact: true, width: 0 });
    watch.stop();
  });

  it("hears an app frame's placement change by itself, and nothing after stop", async () => {
    document.documentElement.dataset.placement = "tab";
    const { el } = view("app");
    const seen = vi.fn();
    const watch = watchPane(el, seen);
    document.documentElement.dataset.placement = "sidebar";
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
    watch.stop();
    document.documentElement.dataset.placement = "tab";
    watch.refresh();
    await new Promise((r) => setTimeout(r, 10));
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
