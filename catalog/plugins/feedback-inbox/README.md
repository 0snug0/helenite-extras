# Feedback inbox

A view of the bug reports and requests agents file in `feedback/` in your Helenite folder (`~/.helenite/feedback`). Open it from the rail or with the command **Open feedback inbox**. The rail icon counts new reports.

- **Make a ticket** files the report through the Work queue. The ticket asks the worker to first check that the problem still happens. The report is marked `status: ticketed` with the ticket's id.
- **Dismiss** marks it `status: dismissed`. A report is never deleted.
- **Already handled.** A new report that a ticket's description names (the report's file name, or the time it starts with) shows under **Ticketed**, with the ticket's id and lane, and leaves the count. Its file is not changed. One named only in a ticket's log stays in New, and says which ticket. With several tickets, the open one wins, else the one closed last. Without the Work queue nothing is matched.
- **Move back to New**, in an open report's header, writes `matching: off` in the report, and no ticket moves it again.

It reads and writes files outside the vault, so turning it on asks for full access.
