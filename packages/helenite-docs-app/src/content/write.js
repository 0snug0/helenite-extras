// The "Write" group: the markdown workspace, vaults, and what comes with notes.
export default {
	id: "write",
	title: "Write",
	intro: "A markdown workspace that keeps your notes as plain files.",
	features: [
		{
			id: "markdown",
			title: "Markdown first",
			summary: "A Live Preview editor over plain markdown files. Obsidian plugins and themes keep working.",
			body: [
				"Notes are markdown files in a folder you own. The editor is built on CodeMirror 6 and shows formatting as you type (Live Preview), so there is nothing to export and no lock-in.",
				"Helenite implements the Obsidian plugin API, so community plugins and themes written for Obsidian load as they are.",
			],
			points: ["Live Preview, Source and Reading views", "Obsidian-compatible plugins and themes", "Files stay readable in any other editor"],
			where: ["packages/editor", "packages/obsidian-api", "packages/markdown-render"],
		},
		{
			id: "vaults",
			title: "Vaults and Home",
			summary: "Switch vaults instantly. Each keeps its own layout, shortcuts and plugin settings.",
			body: [
				"A vault is a folder. Helenite keeps its own data in a Home folder, and each vault remembers how you left it: the open tabs and panes, the rail shortcuts, and which plugins are on with what settings.",
			],
			points: ["Instant vault switching", "A saved layout per vault", "Rail shortcuts per vault", "Plugin and settings overrides per vault"],
			where: ["core-vault-switcher", "core-switcher"],
		},
		{
			id: "files",
			title: "Files and search",
			summary: "A file explorer, a command palette, latest files and hotkeys for moving around quickly.",
			body: ["Open any note with the command palette, jump back to what you touched last, and move through folders in the file explorer."],
			points: ["File explorer", "Command palette", "Latest files", "Configurable hotkeys"],
			where: ["core-file-explorer", "core-command-palette", "core-latest-files", "core-hotkeys"],
		},
		{
			id: "properties",
			title: "Properties and boards",
			summary: "Edit a note's properties in a form, and turn notes into a Kanban board.",
			body: ["Frontmatter shows as editable properties. The Kanban plugin builds a board whose cards are notes, so moving a card edits the note."],
			points: ["Typed property editor", "Kanban boards from notes"],
			where: ["core-properties", "helenite-kanban"],
		},
		{
			id: "import",
			title: "Import",
			summary: "Bring in an Obsidian vault as it is.",
			body: ["Point the importer at an existing vault. Notes, attachments and settings come across, and plugins and themes are picked up by the compatibility layer."],
			points: ["Obsidian vaults", "Nothing rewritten in your notes"],
			where: ["core-importer", "packages/importer"],
		},
	],
};
