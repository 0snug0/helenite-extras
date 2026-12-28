# Worktrees

The folders agents worked in and left behind: how large each is, what still holds it, and a button to remove those that hold nothing. Open it with the command **Worktrees: Show**, in a tab, or **Worktrees: Show in right sidebar**. It lists the worktrees of the git repository the project is in, without the main one.

- **Can go**: removing it loses nothing but files git ignores. Only these can be removed, one by one or all together, and always after a dialog.
- **Look first**: something is only there, its ticket is still open, or a check failed. The badge says what, and the whole reason shows on hover.
- **In use**: it is locked, or a session, a program or a project is open in it.

Each worktree is checked again right before `git worktree remove`; one that changed meanwhile stays, and the view says why. Branches are never deleted. Removing may free less than the sizes add up to, as copies can share files on disk.

With the [Changes](../changes/README.md) plugin on, each row has an icon that shows what changed in that worktree.

Titles and status come from Helenite's **Work queue** plugin. A folder belongs to a ticket when its name starts with the ticket's id and a hyphen. When the queue is off or has no such ticket, the folder is never under Can go.

It asks for the `shell` permission: it runs `git`, `lsof`, `find` and `du`, on this computer only.

## Development

### What keeps a worktree

| Found | Where |
| --- | --- |
| A file that is changed, new or staged, or one git was told not to watch; an unfinished merge or rebase | `src/loss.ts` |
| A commit no branch has, also one left behind | `src/loss.ts` |
| Another repository or worktree inside it, also in an ignored folder | `src/loss.ts` |
| A submodule with changes, a stash, commits not pushed or a worktree of its own, or its repository left after it was taken out | `src/loss.ts` |
| A lock (but not one of a Claude Code session that is gone), a running program, an open project | `src/in-use.ts` |
| An open session of its ticket, an open ticket, a ticket that cannot be found | `src/sort.ts` |

The checks come from the Work queue's own cleanup (`plugins/core-work-queue/src/worktrees` in the helenite repository) and are stricter: that one passes over changed build output and lock files.

`src/model.ts` runs the checks, the measuring and the removal, `src/queue.ts` reads the Work queue plugin, `src/view.ts` draws. The tests make real repositories in a temporary folder. Never try a removal on a repository you need.
