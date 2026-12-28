# Formatting keys

Bold, italic and links while you write a note.

| Command | Key | What it does |
| --- | --- | --- |
| Toggle bold | `Cmd+B` | `**text**` |
| Toggle italics | `Cmd+I` | `*text*` |
| Insert link | `Cmd+K` | `[text](address)` |
| Toggle strikethrough, highlight, code | none | `~~text~~`, `==text==`, `` `text` `` |
| Toggle checkbox status | none | `- [ ]`, then `- [x]`, then `- [ ]` again |

- They work on the selection, or on the word at the cursor. With no word, you get an empty pair to type in.
- The same key again takes the marks away, also from anywhere inside the marked words.
- Several lines each get their own marks, after any list or heading sign. Spaces at the ends stay outside.
- **Insert link** uses the web address you copied, if the clipboard holds one and nothing else. The clipboard is read only when you run it. A selected web address becomes the link's address.
- One undo takes back one press. In Reading view the commands do nothing.

## Development

`src/inline.ts`, `src/link.ts` and `src/checklist.ts` are pure and tested: text and selections in, changes and new selections out.
