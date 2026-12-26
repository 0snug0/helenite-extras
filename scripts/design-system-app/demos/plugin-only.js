// Two families stay in the helenite module that plugins use:
ui.callout(el, { tone: 'info', text: 'ui.dialog draws a plugin\'s own content in a modal. An app frame cannot draw outside itself, so it sends the host a modal spec instead: ui.confirm, ui.prompt, ui.choose, ui.form and ui.modal.' });
ui.callout(el, { tone: 'info', text: 'ui.settings.* (sections, summary and sub-page rows, settings cards, which projects may use a thing, set only for this project) are rows in Helenite\'s Settings window, built on Obsidian\'s Setting. An app has no settings tab; use ui.field, ui.toggle, ui.dropdown and ui.card.' });
ui.callout(el, { tone: 'info', text: 'ui.markdownField is the app\'s own markdown editor, so only a plugin has it. An app takes markdown in ui.textInput({ multiline: true }).' });
ui.button(el, { text: 'See them in Settings, Design system', variant: 'link', onClick: () => ui.notice('Open Settings, then Design system') });
