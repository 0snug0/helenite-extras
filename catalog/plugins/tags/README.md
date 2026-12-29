# Tags

Your tags, and the notes that have them.

- **The pane** in the right side bar lists the project's tags with how many notes have each. Open it with the command **Tags: Show**. Click a tag to open its notes under it, then a note to open it at the line with the tag (hold Cmd for a new tab).
- **A click on a tag** in a note opens the pane at that tag: in Reading view and Live Preview, and with Cmd in Source mode.
- **Suggestions.** Type `#` and a letter to pick a tag you already use.

Tags in the text and in the `tags` and `tag` properties both count. `#Trip` and `#trip` are one tag, a parent such as `#trip` counts the notes under `#trip/japan`, and notes in `Chats/` are left out.

## Development

`src/index.ts` (the tags), `src/tree.ts` (their order) and `src/query.ts` (when suggestions open) are pure and tested. `src/view.ts` draws, `src/clicks.ts` handles clicks, `src/suggest.ts` the list.
