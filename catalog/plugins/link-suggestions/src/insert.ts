// What Enter writes: the link, and exactly one closing `]]` whatever was already after the cursor.

export interface Insertion {
  /** Goes after the `[[`, replacing the typed text and `eat` characters after it. */
  text: string;
  eat: number;
  /** Where the cursor lands, counted from the `[[`'s end. */
  cursor: number;
}

/**
 * @param link the target, such as `Note`, `Note#Heading` or `Note|alias`
 * @param after the rest of the line, from the cursor
 */
export function insertion(link: string, after: string): Insertion {
  // Inside a link that already has its own heading or shown text: swap the name and keep that tail.
  const tail = /^([^[\]|#]*)([|#][^[\]]*)\]\]/.exec(after);
  if (tail) {
    const name = link.split('|')[0]!;
    return { text: name, eat: tail[1]!.length, cursor: name.length + tail[2]!.length + 2 };
  }
  // Brackets already there (or the rest of a link being edited) are replaced, never doubled.
  const closed = /^[^[\]|#]*\]\]/.exec(after) ?? /^\]/.exec(after);
  return { text: `${link}]]`, eat: closed ? closed[0].length : 0, cursor: link.length + 2 };
}

/** A heading as a link can name it: the characters that end or split a link are dropped. */
export const headingTarget = (heading: string) => heading.replace(/%%|\[\[|\]\]|[#|^:\\]/g, ' ').replace(/\s+/g, ' ').trim();

/** Text shown after `|`: it cannot close the link or split it. */
export const shownText = (text: string) => text.replace(/\[\[|\]\]|[[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
