// The intro shown above the first group: the problem Helenite answers, how it compares, and the build loop.
// Every claim names a shipped feature; Cloud is planned.
export default {
	problem: "You build an app with Claude Code, and then you have to ask where it runs and whether it is still up. Helenite gives each app one address, and the app stays in the folder Claude Code works in.",
	obsidian: "Like Obsidian: a vault of markdown notes you open on your computer, with Obsidian plugins and themes running in it.",
	vscode: "Like VS Code: a workspace for working on code with an AI agent, with terminals, git and agent panes beside your notes, and a chat view over Claude Code's terminal.",
	loop: "Scaffold an app with create-helenite, change it by chat with Claude Code, and see it in an app tab and at its address.",
	links: [
		{ page: "build", feature: "vibe", text: "The build loop" },
		{ page: "build", feature: "publish", text: "Addresses" },
	],
};
