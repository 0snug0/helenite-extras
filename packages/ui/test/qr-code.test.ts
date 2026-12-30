import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import jsQR from "jsqr";
import { afterEach, describe, expect, it } from "vitest";
import { qrCode } from "../src";
import { QR_MAX_BYTES, qrEncode } from "../src/qr-encode";
import { designSystemCss } from "./ds-css";

const css = designSystemCss();
const styling = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
const host = () => document.body.appendChild(document.createElement("div"));
const draw = (text: string, size?: number) => qrCode(host(), { text, label: "Open it", size });

/** The drawn SVG as pixels, `scale` to a module, read from its path as a browser fills it. */
function scan(el: HTMLElement, scale = 3): string | undefined {
  const across = Number(el.querySelector("svg")!.getAttribute("viewBox")!.split(" ")[2]);
  const side = across * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (const [, x, y, w] of el.querySelector("path")!.getAttribute("d")!.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
    for (let py = Number(y) * scale; py < (Number(y) + 1) * scale; py++) for (let px = Number(x) * scale; px < (Number(x) + Number(w)) * scale; px++) pixels.fill(0, (py * side + px) * 4, (py * side + px) * 4 + 3);
  }
  return jsQR(pixels, side, side, { inversionAttempts: "dontInvert" })?.data;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("qrCode", () => {
  it("a reader gets a short address out of it", () => {
    expect(scan(draw("https://ana.helenite.app"))).toBe("https://ana.helenite.app");
  });

  it("a reader gets a 200-character address out of it", () => {
    const address = "https://ana.helenite.app/reading-list?invite=".padEnd(200, "k7Qw2Zr9_-");
    expect(address.length).toBe(200);
    expect(scan(draw(address))).toBe(address);
  });

  it("a reader gets any text out of it, letters beyond ASCII too", () => {
    for (const text of ["a", "https://ana.helenite.app/büchér/読書?q=1&b=%20#x", "HTTPS://A.B/123"]) expect(scan(draw(text))).toBe(text);
  });

  it("every size of code reads, filled to the last byte", () => {
    const seen = new Set<number>();
    // The most that fits each version at level M.
    const full = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666, 711, 779, 857, 911, 997, 1059, 1125, 1190, 1264, 1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989, 2099, 2213, 2331];
    full.forEach((length, i) => {
      const text = Array.from({ length }, (_, n) => String.fromCharCode(33 + ((n * 7 + i) % 90))).join("");
      const el = draw(text);
      expect(qrEncode(text).length, `version ${i + 1}`).toBe(i * 4 + 21);
      expect(scan(el, 2), `version ${i + 1}`).toBe(text);
      seen.add(i);
    });
    expect(seen.size).toBe(40);
  }, 60_000);

  it("says so when the text does not fit", () => {
    expect(() => draw("x".repeat(QR_MAX_BYTES + 1))).toThrow(RangeError);
    expect(document.querySelector(".hel-qr-code")).toBeNull();
  });

  it("is one image named by its label, and never says the text", () => {
    const el = draw("https://ana.helenite.app");
    expect([el.getAttribute("role"), el.getAttribute("aria-label"), el.title, el.textContent]).toEqual(["img", "Open it", "", ""]);
    expect(el.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("keeps four modules of white on each side", () => {
    const el = draw("https://ana.helenite.app");
    const across = qrEncode("https://ana.helenite.app").length;
    expect(el.querySelector("svg")!.getAttribute("viewBox")).toBe(`0 0 ${across + 8} ${across + 8}`);
    const runs = [...el.querySelector("path")!.getAttribute("d")!.matchAll(/M(\d+) (\d+)h(\d+)/g)].map((m) => m.slice(1).map(Number));
    expect([Math.min(...runs.map((r) => r[0]!)), Math.min(...runs.map((r) => r[1]!)), Math.max(...runs.map((r) => r[0]! + r[2]!)), Math.max(...runs.map((r) => r[1]! + 1))]).toEqual([4, 4, across + 4, across + 4]);
  });

  it("is 176px, or the size given", () => {
    const width = (size?: number) => ["width", "height"].map((a) => draw("a", size).querySelector("svg")!.getAttribute(a));
    expect(width()).toEqual(["176", "176"]);
    expect(width(240)).toEqual(["240", "240"]);
    for (const wrong of [0, -5, NaN, Infinity]) expect(width(wrong)).toEqual(["176", "176"]);
  });

  it("takes its colours from tokens that no colour scheme changes", () => {
    expect(css).toContain(".hel-qr-code-dark { fill: var(--hel-qr-code-dark); }");
    expect(css).toContain(".hel-qr-code-light { fill: var(--hel-qr-code-light); }");
    expect(css.match(/--hel-qr-code-dark:[^;]*/g)).toEqual(["--hel-qr-code-dark: #000"]);
    expect(css.match(/--hel-qr-code-light:[^;]*/g)).toEqual(["--hel-qr-code-light: #fff"]);
    // Where the stylesheet is not loaded it is still dark on white.
    const el = draw("a");
    expect([el.querySelector("path")!.getAttribute("fill"), el.querySelector("rect")!.getAttribute("fill")]).toEqual(["black", "white"]);
  });

  it("STYLING.md has a row for each class and token", () => {
    for (const name of ["| `hel-qr-code` |", "| `hel-qr-code-dark` / `hel-qr-code-light` |", "| `--hel-qr-code-dark` |", "| `--hel-qr-code-light` |"]) expect(styling).toContain(name);
  });
});
