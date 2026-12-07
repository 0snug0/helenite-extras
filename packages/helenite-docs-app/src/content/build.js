// The "Build apps" group: micro-apps, connectors, the design system and the scaffolder.
export default {
	id: "build",
	title: "Build apps",
	intro: "Turn your notes into small apps, and share how they look and work.",
	features: [
		{
			id: "apps",
			title: "Micro-apps",
			summary: "Small apps that run in a sandbox and read your notes.",
			body: [
				"An app is a folder with a manifest and a script. It runs in a sandboxed frame with no network and no direct access to your files; it asks for what it needs and you approve it.",
				"The same app opens in a tab, in the sidebar or embedded in a note.",
			],
			points: ["Sandboxed, with approved permissions", "Tab, sidebar or embed", "Back and Forward work in every app"],
			where: ["core-app-host", "core-apps", "packages/apps-runtime"],
			open: { app: "plugin-studio", text: "Open Plugin Studio" },
		},
		{
			id: "connectors",
			title: "Connectors",
			summary: "Let an app use a service without ever seeing the secret.",
			body: ["A connector describes a service. The app asks to call it and Helenite adds the credential, so the key never reaches the app."],
			points: ["Secrets stay outside apps", "Described once, used by many apps"],
			where: ["extras/packages/connectors"],
		},
		{
			id: "design-system",
			title: "Design System",
			summary: "One set of parts and tokens for plugins, apps and themes.",
			body: ["The parts in @helenite/ui-kit give every plugin and app the same buttons, cards and lists, and follow the active theme, light or dark."],
			points: ["Parts and design tokens", "Light and dark from the theme", "A check that finds hand-built controls"],
			where: ["@helenite/ui-kit", "@helenite/base-theme"],
			open: { app: "design-system", text: "Open Design System" },
		},
		{
			id: "create",
			title: "create-helenite",
			summary: "A command that scaffolds a plugin, app or theme.",
			body: ["Run it to start a Vite and Preact app, a plugin project or a theme with the right files and checks already in place."],
			points: ["Plugins, apps and themes", "Vite and Preact for apps"],
			where: ["packages/create-helenite"],
		},
		{
			id: "publish",
			title: "Publishing",
			summary: "Open an app as a web page. Hosted publishing is planned.",
			planned: true,
			body: ["This page is an example: the same app runs in Helenite and as a static page. Publishing apps from Helenite to a web address is planned and not available yet."],
			points: ["Same code in the app and on the web", "Hosted publishing: planned"],
			where: [],
		},
	],
};
