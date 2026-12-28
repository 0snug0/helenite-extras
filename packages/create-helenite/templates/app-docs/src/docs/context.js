// What a page needs from the app: `follow(href)` opens a link (another page, an app or the web), `share(id)` gives what
// to copy for a section of the page (none: no link button).
import { createContext } from "preact";

export const DocsContext = createContext({ follow: () => {} });
