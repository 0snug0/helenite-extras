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
			title: "Publishing and addresses",
			summary: "Open a vault or an app at a web address, for the people you invite.",
			body: [
				"Publishing puts a vault or an app at a web address such as name.helenite.app. Your computer connects out to helenite.app, so there is no tunnel to set up, and visitors sign in with an invite link or Google before they see anything.",
				"Readable while your computer is off (Cloud) is planned and not available yet.",
			],
			points: ["A free name.helenite.app address", "Invite links or Google sign-in", "Cloud: planned"],
			where: ["core-publish", "services/relay"],
		},
		{
			id: "vibe",
			title: "The build loop",
			summary: "Scaffold an app, change it by chat with Claude Code, and see it at its address.",
			body: [
				"Start an app with create-helenite in your vault. Ask Claude Code, in a terminal pane beside it, to change it. The app reloads in its tab as it is rebuilt, and once published it is at the same address every time.",
				"This guide is built the same way: one app that runs in Helenite and as a web page.",
			],
			points: ["create-helenite scaffolds the app", "Claude Code works in the same folder", "A sandboxed app tab and a web address"],
			where: ["packages/create-helenite", "core-terminal", "core-app-host", "core-publish"],
		},
	],
};
