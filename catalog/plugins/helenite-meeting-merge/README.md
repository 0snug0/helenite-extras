# Meeting Merge

One note per meeting. Meeting notes often come from several writers (a recorder's AI notes, a local transcription tool, a calendar sync), and each matches existing notes its own way, so one meeting ends up as two notes, or as one note with two near-identical summaries. Meeting Merge finds the duplicates, merges them, and combines the summaries.

Install it from the plugin browser (it is in `catalog.json`), or build it (`pnpm build` at the repository root) and copy `dist/` to `<vault>/.helenite/plugins/helenite-meeting-merge/`. It asks for `fs:vault` (it edits and trashes notes) and `shell` (only used when the summary generator is a command).

## What counts as a meeting note

A note in the **Folder** glob (default `Meetings/**`) whose `Type` property is `Meeting`. It reads these properties (names can be changed in Settings, **Property names**):

| Property | Used for |
| --- | --- |
| `Event-id` | Same non-empty id: the same meeting |
| `Date` | `YYYY-MM-DD`; without it, a date at the start of the file name (`20260304-Title.md`) |
| `Start` | `HH:MM` |
| `Attendees` | A list; on a merge the note with more attendees stays |
| `Alias` | Other titles, compared as well as the file name |
| `Part-Kept: true`, `Part-Of` | An intentionally separate part of a meeting: never offered |
| `Merge-Kept` | Notes the user chose to keep separate from this one (written by **Keep separate**) |

## Finding duplicates

Run **Find duplicate meetings** (or **Open duplicate meetings in right sidebar**). Two notes are a candidate pair when:

1. they have the same non-empty event id, or
2. on the same date, their start times are at most **Start time window** minutes apart (default 20), unless both have different event ids, or
3. on the same date, their titles are at least **Title similarity** alike (default 80%). Titles are compared without case, a date prefix, or the separators writers swap: `Acme __ Corp`, `Acme <> Corp`, `Acme_Corp` and `Acme-Corp` are the same title.

The review view lists each pair with the reason and the generated sections each note has. Click a title to open the note (Ctrl or Cmd: in a new tab), or a row for the pair's details; the tab's Back and Forward buttons move between them.

**Merge** keeps one note: the one with an event id, then the one with more attendees, then the older one. It gets the other's properties (its own values win; lists are joined), its marker blocks (an empty block is filled; when both are filled and differ, the other's is added right after as `<!-- BEGIN X (merged) -->`, which counts as source X for the combined summary) and every human-written list item (with its sub-items), table and line it lacks, under the same heading or as a new section at the end. The other note's relative links and embeds are adjusted when the kept note is in another folder. Links to the other note, anywhere in the vault, point at the kept note (not inside code); then the other note goes to the trash. If the kept note no longer has the merged text just before that (another writer replaced it), the other note is left in place and you are told. **Keep separate** writes `Merge-Kept` in both notes, so the pair is not offered again.

## Combined summary

Generated sections are marker blocks, each under a heading:

```markdown
### Zoom Notes
<!-- BEGIN ZOOM NOTES -->
## Key Outcomes
- ...
<!-- END ZOOM NOTES -->
```

When a meeting note has two or more filled blocks named in **Source sections** (default `ZOOM NOTES, LOCAL SUMMARY`), it gets one `### Summary` with a `<!-- BEGIN MEETING SUMMARY -->` block after its title, and the properties `Summary-Sources` and `Summary-Hash`. `MEETING SUMMARY` itself is never a source. Later runs replace only the inside of that block, and only when the sources changed. Nothing outside the block is edited, and `<!--` / `-->` inside it are escaped so it cannot end itself.

- **Model-free** (default): for each heading in any source, the points of every source under it, near-duplicates (85% alike) kept once, a checkbox ticked if any copy is.
- **A command** (desktop only): runs **Command** (default `claude -p`) in your login shell in the vault folder, with the sources and instructions on stdin, and uses its stdout. If it fails, writes nothing or runs past 2 minutes, the model-free summary is used and the error is logged to the console.

Commands: **Combine summaries in this note**, and **Combine summaries in all meetings** (it counts the notes first and asks). With **Update when sources change** on, a meeting note is summarized again a few seconds after one of its sources changes. With **Collapse sources in reading view** on, the source sections of a note with a combined summary start collapsed; click a source heading to show them.

## For other plugins

```js
const mm = app.plugins.getPlugin('helenite-meeting-merge');
await mm.findDuplicates();            // [{ a, b, reason, score, minutes?, date, titles, blocks, survivor }]
await mm.merge(pathA, pathB);         // { survivor, removed, linksUpdated }
await mm.keepSeparate(pathA, pathB);
await mm.summarize(path);             // { path, written, reason, sources }
```

`merge` throws unless both paths are meeting notes and `findDuplicates()` offers them as a pair; `keepSeparate` throws for a note that is not a meeting note.

A tool that writes meeting notes as whole files (a calendar or recorder sync) should find its note by `Event-id`, not by file name: after a merge the other file name is gone, and a writer that recreates or overwrites it brings the duplicate back. A merge checks the kept note just before trashing the other one and stops if it was overwritten meanwhile.

## Development

`src/match.ts`, `merge.ts`, `summary.ts` and `markdown.ts` are pure text functions with unit tests in `test/`. `test/plugin.test.ts` loads the built plugin into a real Helenite App; it runs from the app's checkout, or here with `HELENITE_APP=<app checkout> pnpm test`.
