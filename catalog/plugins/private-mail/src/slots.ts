// Places other parts of the plugin draw into, so that each adds its section from its own folder.

/** Where a message screen section stands: lower first. The answer to a message comes right under it, then the rest of its thread. */
export const MESSAGE_ORDER = { answers: 10, thread: 20, suggestions: 30, reply: 40 } as const;

export interface Section<C> {
  id: string;
  order: number;
  /** Draws into its own element. One it leaves empty is taken away. */
  draw(el: HTMLElement, ctx: C): void;
}

export class Slot<C> {
  private sections: Section<C>[] = [];

  /** Adds a section, replacing one with the same id. */
  add(section: Section<C>): void {
    this.sections = [...this.sections.filter((s) => s.id !== section.id), section].sort((a, b) => a.order - b.order);
  }

  ids(): string[] {
    return this.sections.map((s) => s.id);
  }

  draw(parent: HTMLElement, ctx: C): void {
    for (const s of this.sections) {
      const el = parent.createDiv({ cls: 'private-mail-section' });
      el.dataset.section = s.id;
      try {
        s.draw(el, ctx);
      } catch (e) {
        console.error(`private-mail: section ${s.id} failed`, e);
      }
      if (!el.hasChildNodes()) el.remove();
    }
  }
}
