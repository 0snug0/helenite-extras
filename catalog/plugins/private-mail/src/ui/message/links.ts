// Text that others wrote, never as HTML.

/** Plain text as text, with its web addresses as links. */
export function linkText(box: HTMLElement, text: string): void {
  for (const [i, part] of text.split(/(https?:\/\/[^\s<>"“”]*[^\s<>"“”.,:;!?'’)\]])/gi).entries()) {
    if (i % 2) box.createEl('a', { text: part, href: part, attr: { target: '_blank', rel: 'noopener noreferrer' } });
    else if (part) box.appendText(part);
  }
}
