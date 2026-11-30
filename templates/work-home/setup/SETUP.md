# Set up the Work Home vault

You are setting up a new vault made from the **Work Home** template. Work through the steps in order and ask the user each question as a widget, one step at a time. Read `README.md` at the vault root first: it says what each page reads and the request contract.

## 1. Where the notes are

Ask where the user's meeting, account, email, chat draft and weekly review notes live, and which frontmatter fields they use (the meeting date, the calendar event id, the customer account). The defaults are the sample vault's folders and fields (`Meetings`, `Accounts`, `Inbox/Email`, `Inbox/Slack/Open`, `Reviews`; `Date`, `Event-id`, `Account`). Write only the values that differ into `.helenite/apps/home/settings.json` as a flat object, for example `{ "accountField": "Company" }`; the setting names and labels are in `Apps/Home/app.md`.

If a folder differs, change the matching glob under `vault.read` in `Apps/Home/app.md` too, and tell the user Helenite will ask them to approve the app's permissions again.

## 2. The schedule

Ask how the calendar reaches the vault. The Today page reads `System/Schedule.md` (one section per day, a table per day: see the README) and, for today, `System/State/.schedule-today.json` with the calendar's event ids; best of all `System/State/.schedule-week.json`, the same days with ids and the user's responses, declined meetings included (its shape is in the README). If the user's sync writes elsewhere, set `scheduleNote`, `scheduleJson` and `scheduleEventsFile`, and add the paths to `vault.read`.

## 3. Work Bridge

Prep, Triage now, Draft follow-ups, Find duplicates, Merge, Combine, Keep separate and Summarize write request files to `System/Requests/` for a vault plugin to run. Ask whether the user runs **Work Bridge** (or another plugin that serves the contract in the README). Without it the pages still show everything, and those buttons say "Work Bridge isn't running". Put the user's own words for turning it on in the `bridgeHelp` setting.

## 4. The sample notes

Ask whether to keep the sample notes (Acme Corp, Globex, Initech, Umbrella, dated around November 30, 2026). If not, delete `Meetings/2026/11`, `Accounts/Active/*`, the notes under `Inbox/`, `Reviews/2026-W47.md` and `Reviews/2026-W48.md`, and the two schedule files, but keep `Home.md`, `Apps/Home` and `System/Requests/`.

## 5. Open it

Copy `setup/helenite/plugins/core-apps/data.json` into the vault's `.helenite/plugins/core-apps/data.json` (or merge its entry into an existing one) so Home is in the Apps quick access. Open `Home.md`, approve the app's permissions, and walk the five pages with the user, then the tab's Back and Forward buttons.
