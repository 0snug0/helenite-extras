# Search

A pane that finds words inside your notes.

- **Open it** with Cmd+Shift+F, or type in the address bar and pick **Search notes for “…”**. It opens in the left panel; drag it to a tab if you like. On the work queue board Cmd+Shift+F keeps searching tickets.
- **Words** match in any order, anywhere in the note. Put a phrase in "quotes". The first icon matches case.
- **Agent sessions** (`Chats/`) are left out until you turn on their icon. The choice is remembered.
- **Results** are grouped by note, the last changed first. Click a line to open its note, or Cmd+click for a new tab. In editing view the note opens at that line. A search stops at 200 notes and says so.

It reads the notes as you type (`vault.cachedRead`) and keeps no index. Press Enter to search again after notes change. If you use Omnisearch, keep one of the two on: both answer the same key.

`src/query.ts` is the matcher and `src/search.ts` the cancellable run; both are pure and tested. `src/view.ts` draws the pane.
