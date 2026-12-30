import { useFormat, useNotes } from "./helenite/index.jsx";

export default function App() {
	const { notes, loading, error, refresh } = useNotes({ from: "**/*.md", sort: (a, b) => b.mtime - a.mtime, limit: 10 });
	// Draw for the width the app has: it changes as its panel is resized.
	const [ref, format] = useFormat();
	return (
		<div class="app" ref={ref}>
			<h1>{{{nameJs}}}</h1>
			<p class="muted">The ten notes you edited last.</p>
			{loading && <p class="muted">Loading…</p>}
			{error && <p>Could not read notes: {String(error.message ?? error)}</p>}
			<ul class={format === "narrow" ? undefined : "app-grid"}>{notes.map((n) => <li key={n.path}>{n.basename}</li>)}</ul>
			{/* hel-ignore control: the plain starter has no parts; --design-system modern, or @helenite/ui-kit, brings them */}
			<button onClick={refresh}>Refresh</button>
		</div>
	);
}
