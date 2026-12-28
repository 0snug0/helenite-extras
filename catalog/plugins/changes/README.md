# Changes

What an agent changed, file by file and line by line, before or after it is committed. Open it with the command **Changes: Show**, in a tab, or **Changes: Show in right sidebar**. In the [Worktrees](../worktrees/README.md) plugin, the **Show changes** icon on a row opens it on that worktree.

Pick a copy of the project at the top:

- **A worktree**, under its ticket's id and title, or its folder's name. It shows everything since the worktree left the main branch, committed or not. The one worked in last comes first.
- **This project: not committed**, which comes last.

Each file is a row with an icon (new, changed, deleted or renamed) and how many lines came and went. Click it to see the lines. New files that were never added to git are listed too, and files git ignores are not. A picture or another file that is not text says **Not text** and does not open.

The view does not follow the files by itself: click the arrows at the top right to read them again. What is open and where you scrolled to stay.

It never commits, undoes or changes a file, also not git's own index. It asks for the `shell` permission to run `git`, on this computer only. Titles come from Helenite's **Work queue** plugin, and it works without it.

## Comment on a line

In a worktree whose ticket is still open you can say what is wrong with a line, and send all your comments to the ticket's session at once.

1. Point at a line, or reach it with the Tab key, and click the comment icon at its end. Write in the box under the line and press Enter; Shift+Enter starts a new line, and Escape closes the box.
2. The comment stays under its line, where you can edit or remove it. Nothing is sent yet.
3. Click **Send** at the top right, which shows how many there are. They become one comment on the ticket, each with its file, line number, the line itself and what you wrote. The session gets it as it gets any comment of yours.

Comments you have not sent are kept when you close the tab or Helenite. A comment never moves to another line: when its line changed or moved, it shows at the top of its file with the line as it was, and you can still send it. When the file is no longer among the changes, it shows above the files.

There are no comment icons on the project itself, on a worktree without a ticket or with a finished one, when the Work queue plugin is off, or in a Helenite older than this version of the plugin.

## How it compares

| Copy | Compared with |
| --- | --- |
| A worktree | The commit where it left `origin/main`, `main`, `origin/master` or `master`, the first of them there is |
| A worktree when there is no such branch | Its last commit; the counts then end with "not committed" |
| This project | Its last commit |
| A repository with no commit | Nothing: every file is new |

A session's details compare the same way but leave out new files that were never added to git, so the count here can be higher.

## Where things are

`src/copies.ts` lists the copies, `src/changes.ts` reads the files and one file's lines with git, `src/lines.ts` turns git's output into the lines `ui.diff` draws, `src/view.ts` draws, `src/comments.ts` finds a comment's line, writes the message and keeps what is not sent (in the plugin's `data.json`, by worktree), and `src/notes.ts` draws the comments of one file. Running git, listing worktrees and reading tickets come from the Worktrees plugin (`../worktrees/src`) and are built into this one. A file's lines are read only when it is opened, and 200 files are drawn at a time. The tests make real repositories in a temporary folder.
