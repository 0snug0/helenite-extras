import { describe, expect, it } from "vitest";
import { designSystemCss } from "./ds-css";

const css = designSystemCss();

describe("busy styling", () => {
  it("a busy button keeps full colour and shows a spinner after 200 ms", () => {
    expect(css).toContain(".hel-button.is-busy, button.hel-button.is-busy:disabled { opacity: 1; cursor: progress; }");
    expect(css).toContain("hel-busy-hide 0s linear 200ms forwards");
    expect(css).toContain("hel-busy-show 0s linear 200ms backwards");
    expect(css).toContain(".hel-composer.is-card .hel-composer-send.clickable-icon.is-busy:disabled { opacity: 1; }");
  });

  it("a busy card ignores the pointer without fading", () => {
    expect(css).toContain(".hel-card.is-busy { pointer-events: none; }");
  });
});
