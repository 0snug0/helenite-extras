import { button } from "./button";
import { make } from "./states";

export interface PictureOption {
  /** Under the picture, and the button's name. */
  label: string;
  /** A muted line under the label. */
  description?: string;
  /** Draws the picture: an image, a drawn mockup. It is only looked at, never pressed. */
  draw: (el: HTMLElement) => void;
}

export interface PictureChoiceOptions {
  options: readonly PictureOption[];
  /** The group's accessible name: what is asked. */
  label: string;
  onPick: (index: number) => void;
  /** Shows a picture at its full size. Without it there is no button for that. */
  onEnlarge?: (index: number) => void;
}

export interface PictureChoiceHandle {
  el: HTMLElement;
  /** Nothing can be picked while an answer is on its way. */
  setDisabled(d: boolean): void;
}

/** A choice between pictures: each is a button, side by side while there is room. A press picks it at once. */
export function pictureChoice(parent: HTMLElement, o: PictureChoiceOptions): PictureChoiceHandle {
  const el = make(parent, "div", ["hel-picture-choice"]);
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", o.label);
  const picks = o.options.map((x, i) => {
    const cell = make(el, "div", ["hel-picture-choice-cell"]);
    const pick = make(cell, "button", ["hel-picture-choice-pick"]) as HTMLButtonElement;
    pick.type = "button";
    pick.setAttribute("aria-label", x.description ? `${x.label}. ${x.description}` : x.label);
    const picture = make(pick, "div", ["hel-picture-choice-picture"]);
    picture.setAttribute("aria-hidden", "true");
    picture.setAttribute("inert", "");
    x.draw(picture);
    make(pick, "span", ["hel-picture-choice-label"], x.label);
    if (x.description) make(pick, "span", ["hel-picture-choice-description"], x.description);
    pick.addEventListener("click", () => o.onPick(i));
    if (o.onEnlarge) button(cell, { variant: "icon", icon: "maximize-2", label: `See ${x.label} larger`, onClick: () => o.onEnlarge!(i) }).el.classList.add("hel-picture-choice-enlarge");
    return pick;
  });
  return {
    el,
    setDisabled(d) {
      for (const p of picks) p.disabled = d;
    },
  };
}
