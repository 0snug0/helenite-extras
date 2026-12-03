---
helenite-app: 1
id: email-triage
name: "Email Triage"
version: 0.1.0
description: "Review what the Gmail Claude Triage script decided, tell it why an email should have gone elsewhere, and fold those lessons into its rules."
stack: { framework: preact, style: none, designSystem: none }
theme: inherit
views:
  - id: main
    title: "Email Triage"
    icon: mail-check
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
net: ["https://script.google.com", "https://script.googleusercontent.com"]
secrets: [{ name: HELENITE_TOKEN, hosts: ["https://script.google.com"] }]
---
# Email Triage

A Helenite front end for [gemini-gmail-filter](https://github.com/0snug0/gemini-gmail-filter), the Apps Script that triages Gmail with Claude and logs every decision to a Google Sheet.

- **Emails**: the triage log, newest first. Open one to see what Claude decided and why. **Correct it** says where it should have gone, why, and whether that holds for just this email, everything from the sender, or mail like it from that domain. **Looks right** records that the decision was good.
- **Lessons**: corrections per week (the number to watch go down), the corrections Claude currently follows, and **Suggest rules**, which asks Claude to fold them into the Rules tab. Applying a suggestion edits the rule and takes the corrections it covers out of the prompt.
- **Rules**: the Rules tab (edit, add, switch on and off), the whitelist and the sender preferences from `RoutingPreferences.js`.
- **Setup**: connects the app to the script through a small web app, `HeleniteBridge.js`, with a token kept in Helenite's secrets.

How it learns: every correction lands in the sheet's **Feedback** tab, and the triage prompt lists the active ones, so the next run follows them. Repeated corrections become rules, and the prompt stays short.

`view.js` and `view.css` are built by Vite from `~/.helenite-app-src/email-triage`; do not edit them.

```helenite-app email-triage
```
