---
helenite-app: 1
id: reading-tracker
name: Reading tracker
version: 0.1.0
description: The books in this vault, as a table where there is room and as a list where there is not.
theme: inherit
views:
  - id: main
    title: Reading tracker
    icon: book-open
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
vault:
  read: ["Books/**"]
---
# Reading tracker

Filmed by `scripts/demo-reactive.mjs`. One note per book in `Books/`, with `author` and `status` as properties.
