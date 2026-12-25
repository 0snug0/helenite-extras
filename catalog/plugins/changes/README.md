# Changes

What an agent changed, file by file and line by line, before or after it is committed. Open it with the command **Changes: Show**, in a tab, or **Changes: Show in right sidebar**. In the [Worktrees](../worktrees/README.md) plugin, the **Show changes** icon on a row opens it on that worktree.

Pick a copy of the project at the top:

- **A worktree**, under its ticket's id and title, or its folder's name. It shows everything since the worktree left the main branch, committed or not. The one worked in last comes first.
- **This project: not committed**, which comes last.

Each file is a row with an icon (new, changed, deleted or renamed) and how many lines came and went. Click it to see the lines. New files that were never added to git are listed too, and files git ignores are not. A picture or another file that is not text says **Not text** and does not open.

The view does not follow the files by itself: click the arrows at the top right to read them again. What is open and where you scrolled to stay.

It only reads. It never commits, undoes or writes anything, also not git's own index. It asks for the `shell` permission to run `git`, on this computer only. Titles come from Helenite's **Work queue** plugin, and it works without it.

## How it compares

| Copy | Compared with |
| --- | --- |
| A worktree | The commit where it left `origin/main`, `main`, `origin/master` or `master`, the first of them there is |
| A worktree when there is no such branch | Its last commit; the counts then end with "not committed" |
| This project | Its last commit |
| A repository with no commit | Nothing: every file is new |

A session's details compare the same way but leave out new files that were never added to git, so the count here can be higher.

## Where things are

`src/copies.ts` lists the copies, `src/changes.ts` reads the files and one file's lines with git, `src/lines.ts` turns git's output into the lines `ui.diff` draws, and `src/view.ts` draws. Running git, listing worktrees and reading tickets come from the Worktrees plugin (`../worktrees/src`) and are built into this one. A file's lines are read only when it is opened, and 200 files are drawn at a time. The tests make real repositories in a temporary folder.
