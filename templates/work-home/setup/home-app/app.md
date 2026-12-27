---
helenite-app: 1
id: home
name: Work Home
version: 0.1.0
description: "A work project's home page: today's schedule with Prep, follow-ups to send, email to triage, customers met and the weekly review, from the project's notes."
theme: inherit
views:
  - id: main
    title: Home
    icon: house
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
vault:
  read:
    - "Meetings/**"
    - "Accounts/**"
    - "Inbox/**"
    - "Reviews/**"
    - "System/Schedule.md"
    - "System/State/.schedule-today.json"
    - "System/State/.schedule-week.json"
    - "System/Requests/**"
  write:
    - "System/Requests/**"
settings:
  meetingsFolder: { default: "Meetings", label: "Folder of meeting notes (Meetings/YYYY/MM/)" }
  accountsFolder: { default: "Accounts", label: "Folder of account notes (an account's note is named after it)" }
  emailFolder: { default: "Inbox/Email", label: "Folder of email notes (Inbox page)" }
  draftsEmailFolder: { default: "Inbox/Email/Open", label: "Folder of email drafts to send (Follow-ups page)" }
  chatFolder: { default: "Inbox/Slack/Open", label: "Folder of chat drafts to send (Follow-ups page)" }
  reviewsFolder: { default: "Reviews", label: "Folder of weekly reviews (named like 2026-W48)" }
  scheduleNote: { default: "System/Schedule.md", label: "Schedule note (one section per day, a table per day)" }
  scheduleJson: { default: "System/State/.schedule-today.json", label: "Today's schedule as JSON, with event ids (optional)" }
  scheduleEventsFile: { default: "System/State/.schedule-week.json", label: "The schedule's days as JSON, with event ids and your responses (optional, read first)" }
  requestsFolder: { default: "System/Requests", label: "Folder the app writes requests to, served by Work Bridge" }
  typeField: { default: "Type", label: "Field that holds a note's type" }
  meetingType: { default: "Meeting", label: "Type of a meeting note" }
  emailType: { default: "Email", label: "Type of an email note" }
  chatType: { default: "Slack", label: "Type of a chat draft" }
  kindField: { default: "Kind", label: "Field that holds an email's kind" }
  composeKind: { default: "compose", label: "Kind of an email draft to send" }
  statusField: { default: "Status", label: "Field that holds a draft's or an email's status" }
  meetingDateField: { default: "Date", label: "Meeting date field" }
  eventIdField: { default: "Event-id", label: "Meeting field with the calendar event id" }
  titleField: { default: "Alias", label: "Meeting title field (else the file name)" }
  accountField: { default: "Account", label: "Meeting field with the customer account" }
  accountStatusField: { default: "Account-Status", label: "Account note field with its status (Customers page)" }
  partOfField: { default: "Part-Of", label: "Field linking a second recording to the first" }
  partKeptField: { default: "Part-Kept", label: "Field set when the parts are kept separate" }
  partsDays: { default: 21, label: "Days back to look for meetings recorded in two parts" }
  prepType: { default: "Prep", label: "Type of a prep note (under the accounts folder; its event-id field names the meeting)" }
  prepMeetingField: { default: "Meeting", label: "Prep note field with the meeting's title (matched with its date when it has no event id)" }
  draftTitleField: { default: "Source-Task", label: "Draft field with the task it follows up" }
  subjectField: { default: "Subject", label: "Email subject field" }
  emailToField: { default: "Reply-To", label: "Email draft recipients field" }
  chatToField: { default: "To", label: "Chat draft recipient field" }
  dueField: { default: "Due", label: "Draft due date field" }
  sourceField: { default: "Source-Note", label: "Draft field with the meeting it came from" }
  fromField: { default: "From", label: "Email sender field" }
  receivedField: { default: "Received", label: "Email received field" }
  priorityField: { default: "Priority", label: "Email priority field (high, medium, low)" }
  reasonField: { default: "Reason", label: "Email field saying why it needs you" }
  reviewSection: { default: "Summary", label: "Section of the weekly review to show" }
  hourHeight: { default: 120, label: "Pixels per hour in the schedule (120 fits three lines in a 30-minute meeting)" }
  multiDayCount: { default: 3, label: "Days in the schedule's multi-day view (2 to 5)" }
  internalDomains: { default: "", label: "Your company's email domains, comma-separated (else your own address's domain)" }
  partnerDomains: { default: "", label: "Partners' email domains, comma-separated (a meeting with only them is a Partner meeting)" }
  customerColumns: { default: "", label: "Extra Customers columns, as field:label pairs separated by commas" }
  chatLabel: { default: "Slack", label: "What chat drafts are called" }
  bridgeHelp: { default: "Install the Work Bridge plugin in this project and turn it on in Settings, Community plugins. It serves the requests in System/Requests.", label: "How to start Work Bridge (shown when it is not running)" }
---
# Work Home

A work vault's home page, in five pages: **Today**, **Follow-ups**, **Inbox**, **Customers** and **Review**. The tab's Back and Forward buttons walk the pages and the Today day and week views, and a note can open any page:

```helenite-app home page=followups
```

`view.js` and `view.css` are built from the source in the template's `setup/home-app` by Vite (`npm run build`); do not edit them by hand.

## Settings

Every folder, note type and field above is a setting. The app cannot change its own settings: set yours in `.helenite/apps/home/settings.json` in the vault (a flat `{ "name": value }` object), then close the Home tab and open it again. If you move a folder, change the `vault.read` globs above to match, and approve the new permissions.

## Actions

Prep, Triage now, Draft follow-ups, Find duplicates, Merge, Combine, Keep separate and Summarize need a shell, so the app only writes a request file to `System/Requests/<id>.json`, and the **Work Bridge** vault plugin runs it and writes `<id>.result.json` beside it. Without the bridge the buttons say "Work Bridge isn't running". The contract is in the template's README.
