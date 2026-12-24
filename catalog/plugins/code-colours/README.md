# Code colours

Code in a note gets your theme's colours in Reading view, the same ones the editor uses.

- Name the language after the opening backticks. It knows TypeScript, JavaScript, JSX, TSX, JSON, YAML, TOML, Bash, CSS, HTML, XML, Markdown, Python, SQL, Swift, Go and Rust, and short names such as `ts`, `js`, `sh`, `zsh`, `yml`, `py`, `md` and `jsonc`.
- A block with no language, or another one, stays plain. So does one over 2,000 lines or 200,000 characters, so a note never opens slowly.
- Copy and the note's text do not change. There are no settings: turn the plugin off to stop it.
- Blocks another plugin draws are left alone. Agent chat and a ticket's own docs are not coloured.

[Prism](https://github.com/PrismJS/prism) 1.30 (MIT) is inside the plugin. Nothing is loaded from the web.
