// Earlier messages: `↑` in a session's empty message box lists what you sent before, and a pick puts it back in the box.
import { Plugin, setTooltip } from 'obsidian';
import { viewOf } from '../../file-mentions/src/session';
import { accountDirs, Conversations, nodeFiles, projectFolders } from '../../search/src/conversations';
import { yourWords } from '../../search/src/transcript';
import { earlier, type Sent } from './messages';
import { recall, type Box } from './recall';
import { firstOfSessions, inSession, type Properties, type Read } from './sessions';

const NEW_SESSION = 'helenite-new-session';

export default class EarlierMessagesPlugin extends Plugin {
  /** Sent since the plugin started, by session; the New session box has the empty name. A conversation's file gets a message only once the agent takes it. */
  private sent = new Map<string, Sent[]>();

  onload(): void {
    const conversations = new Conversations(nodeFiles(), () => projectFolders(accountDirs(this.app)));
    const stop = new AbortController();
    this.register(() => stop.abort());
    const read: Read = (path, enough) => conversations.read(path, stop.signal, enough);
    // Every editor loads this, notes too: it acts only inside a message box (`.hel-composer`).
    this.registerEditorExtension(recall({ on: () => !stop.signal.aborted, box: (el) => this.box(el, read), tooltip: (el, text) => setTooltip(el, text, { placement: 'top' }) }));
  }

  private box(el: HTMLElement, read: Read): Box | null {
    const view = viewOf(this.app, el);
    const id = view?.getState().sessionId;
    if (typeof id === 'string' && id) return this.boxOf(id, () => inSession(id, this.notes(), read));
    return view?.getViewType() === NEW_SESSION ? this.boxOf('', () => firstOfSessions(this.notes(), read)) : null;
  }

  private boxOf(name: string, kept: () => Promise<Sent[]>): Box {
    return {
      messages: async () => earlier([...(await kept()), ...(this.sent.get(name) ?? [])]),
      // The same rules as for a conversation's file: Helenite's own words are not yours.
      sent: (text) => void this.sent.set(name, earlier([...(this.sent.get(name) ?? []), { at: new Date().toISOString(), text: yourWords(text) }])),
    };
  }

  private notes(): Properties[] {
    const { metadataCache, vault } = this.app;
    return vault.getMarkdownFiles().map((f) => metadataCache.getFileCache(f)?.frontmatter).filter((p) => p?.helenite === 'session') as Properties[];
  }
}
