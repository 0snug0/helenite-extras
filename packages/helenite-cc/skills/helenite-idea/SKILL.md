---
name: helenite-idea
description: Use first when someone describes something they want in Helenite, such as "I want to create a sports app in Helenite" or "I want to track my movies", or asks to make a new app, plugin or theme. Turns the one line into a recommended kind with its reason, one short wizard and drawings to approve, then hands over to file a work queue initiative (default) or build it. Nothing is built before the user approves.
---

# From a one-line idea to something built

The user says what they want in a line. You work out what to make, recommend it, ask only what is still open, draw it, and file a ticket or build what they approve. It works for any idea. The user need not know what a plugin or a vault app is.

**Build nothing until the user approves the drawings.** No scaffolding, no `plugin_scaffold`, no files besides the design note.

Skip this skill only when there is already an approved design to build, or the request changes something that exists.

## 1. Interpret

Turn the line into a short statement of what it will do: "I want to track my movies" means a list of the films you have watched and want to watch, with your ratings. Make your best guess. Put it at the top of the wizard's context so the user can correct it there; do not ask them to rephrase.

## 2. Look (no questions yet)

Read the idea, the `[Helenite]` context line and `helenite_context`. Look at the vault's notes for ones the idea would use (folders, frontmatter). Check that it does not exist already: `app_list` for the vault's apps and Helenite's plugin catalog (`catalog.json` if the vault has one, else <https://github.com/0snug0/helenite-extras/blob/main/catalog.json>). If something already does it, say so in the wizard's context and offer it. An empty vault, or one without helenite-extras, is normal: never ask where a repository or a tool is.

## 3. Recommend a kind, with one reason

| Recommend | When the idea is |
| --- | --- |
| **Vault app** | Screens or data of its own: a tracker, a dashboard, a guide, a tool you open |
| **Plugin** | A change to how Helenite or notes behave: a code block in a note, a command, a status bar readout, following what you type |
| **Theme** | Looks only |
| **Apps launcher entry** (`apps_add_entry`) | Quick access to something that exists already |

**The word "app" does not choose the kind.** People say "app" for anything. When both a vault app and a plugin would work, recommend a vault app. Recommend a plugin only when the idea needs what a vault app cannot do, and say why in plain words:

| The user says | Recommend, and why |
| --- | --- |
| "Make me an app that counts the words in the note I'm writing" | A plugin: "A vault app can't follow what you type in a note. A plugin can." |
| "An app for tracking the books I've read" | A vault app: it has screens of its own, made from your notes |

The user always gets the final pick: the wizard asks **What to make** even when they said "app". Leave that question out only when they insisted on a kind ("it must be a plugin").

## 4. One wizard

Call `mcp__helenite__wizard` once, with at most these five steps, in this order. Skip anything the request already answers. In every choice, put your recommendation first with `recommended: true` and say why in its `description`. The `context` holds your statement from step 1 and the recommendation with its reason (the wizard opens as its own tab).

| Step | Ask | Options |
| --- | --- | --- |
| What to make | A `choice` | Vault app, Plugin, Theme; the recommended one first |
| What it does | A `choice` with `multi: true` | Three to five features you propose, in plain words; recommend the ones a first version needs |
| What screens is it for? | A `choice`, then a second `choice` "Add a widget?" with `multi: true` | Reactive (recommended: the whole thing at any width, side bar and phone too), Desktop only, Mobile only; widget Small, Medium, Large ([widgets.md](../helenite-plugin-creator/widgets.md)). Picking no size means no widget |
| Where the information comes from | A `choice` | Your notes, A web service (name it, and say whether it needs a key), Typed by hand |
| How to build it | A `choice` | Work queue initiative (recommended: file an initiative ticket with tasks from the approved design), Build here now (quick create in this chat) |

Add one `text` field, "Anything else?", on the last step. A theme skips the Screens and Information steps.

```json
{
  "title": "Movie tracker",
  "context": "I read your idea as: a list of the films you have watched and want to watch, with your ratings. I recommend a vault app, because it has screens and data of its own. Change anything that is wrong.",
  "steps": [
    { "id": "kind", "title": "What to make", "fields": [
      { "type": "choice", "id": "kind", "label": "What should it be?", "options": [
        { "label": "Vault app", "description": "Its own screens, made from your notes.", "recommended": true },
        { "label": "Plugin", "description": "Changes how Helenite or your notes behave." },
        { "label": "Theme", "description": "Looks only." } ] } ] },
    { "id": "features", "title": "What it does", "fields": [
      { "type": "choice", "id": "features", "label": "Which of these?", "multi": true, "options": [
        { "label": "Watched list with ratings", "recommended": true },
        { "label": "Want to watch", "recommended": true },
        { "label": "Statistics by year" } ] } ] },
    { "id": "screens", "title": "Screens", "fields": [
      { "type": "choice", "id": "screens", "label": "What screens is it for?", "options": [
        { "label": "Reactive", "description": "Fits desktop, side bar and phone.", "recommended": true },
        { "label": "Desktop only", "description": "Hard to use in the side bar or on a phone." },
        { "label": "Mobile only", "description": "Made for phones." } ] },
      { "type": "choice", "id": "widgets", "label": "Add a widget?", "multi": true, "options": [
        { "label": "Small", "description": "The next film to watch.", "recommended": true },
        { "label": "Medium", "description": "The next few." },
        { "label": "Large", "description": "Fills the side panel, with tabs." } ] } ] },
    { "id": "source", "title": "Information", "fields": [
      { "type": "choice", "id": "source", "label": "Where does the information come from?", "options": [
        { "label": "Your notes", "description": "One note per film. No key needed.", "recommended": true },
        { "label": "A web service", "description": "Posters and details from a film database. Needs a free key." },
        { "label": "Typed by hand", "description": "You add films in the app." } ] } ] },
    { "id": "build", "title": "How to build it", "fields": [
      { "type": "choice", "id": "build", "label": "How should this be built?", "options": [
        { "label": "Work queue initiative", "description": "File an initiative ticket with tasks from the approved design.", "recommended": true },
        { "label": "Build here now", "description": "Build it directly in this chat session." } ] },
      { "type": "text", "id": "more", "label": "Anything else?", "multiline": true } ] }
  ]
}
```

## 5. Write the design note, with drawings

Load `helenite-docs`, then write `Designs/<Name>.md` in the vault:

1. One sentence: what you recommend making and why.
2. `mockup` blocks, with real example content:
   - the wide view;
   - the narrow view (Reactive: the whole thing rearranged, nothing removed; Desktop only needs none);
   - each widget size picked, following [widgets.md](../helenite-plugin-creator/widgets.md).
   A theme draws one sample screen twice, in its light and its dark colours.
3. What needs a key or an account, and what is not possible yet.

Open it (`workspace_open`) and run `note_render_check` so the drawings are seen to draw.

## 6. Get approval

Ask with `mcp__helenite__ask` and `review` (the note's path and a summary per section). If they want changes, change the drawings and ask again with only the changed sections.

In a queue session there is nobody to answer a wizard: take your recommendations, write them into the design note, and ask through `queue_close` with outcome needs-user, `questions` and the note in `docs`.

**Build nothing before approval.**

## 7. Hand over

The approved note is the design. What happens next depends on **How to build it**:

### Work queue initiative (default)

Do not build it in this chat session. File it in the work queue as an initiative with tasks:

1. Create the initiative with `mcp__helenite__queue_add` (`kind: "initiative"`, `requested: true`), summarizing the goal and referencing `Designs/<Name>.md`.
2. Attach the approved design note with `mcp__helenite__queue_update` (`docs: ["Designs/<Name>.md"]`).
3. Create child tasks with `mcp__helenite__queue_add` (`parent: <initiative-id>`, `requested: true`) for the parts in the design note (for example: scaffolding and data model, views/screens, widgets and checks).
4. Tell the user the initiative id and task ids, and stop.

### Build here now

Build what the approved note draws, and do not ask its questions again:

| Kind | Next |
| --- | --- |
| Vault app | `helenite-app-frameworks` to scaffold it into `Apps/<Name>`, with `helenite-apps` for the manifest and api |
| Plugin | `helenite-plugin-creator`, with its brief and wizard already answered: build for just this user unless they said it is to be shared, in this vault when it is tied to its notes and in Home otherwise, and propose the settings yourself |
| Theme | The theme guide, <https://github.com/0snug0/helenite-extras/blob/main/docs/dev/themes.md> (the vault need not hold a copy) |
| Launcher entry | `apps_add_entry` |

Then follow `helenite-build-workflow` to build and check it.
