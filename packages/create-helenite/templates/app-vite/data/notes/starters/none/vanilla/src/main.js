// Every app must work with the tab's Back and Forward buttons: pick the screen with watchRoute and go (from ./helenite),
// as soon as there is more than one.
import "./style.css";
import { defineApp, watchFormat, watchNotes } from "./helenite/index.js";

export default defineApp((root) => {
	const doc = root.ownerDocument;
	const make = (tag, props) => Object.assign(doc.createElement(tag), props);
	const app = make("div", { className: "app" });
	const ul = make("ul");
	app.append(make("h1", { textContent: {{nameJs}} }), make("p", { className: "muted", textContent: "The ten notes you edited last." }), ul);
	root.appendChild(app);
	// Draw for the width the app has: it changes as its panel is resized.
	const arrange = (format) => { ul.className = format === "narrow" ? "" : "app-grid"; };
	const layout = watchFormat(app, arrange);
	arrange(layout.format);
	const stop = watchNotes({ from: "**/*.md", sort: (a, b) => b.mtime - a.mtime, limit: 10 }, ({ notes }) => {
		ul.replaceChildren(...notes.map((n) => make("li", { textContent: n.basename })));
	});
	return () => { stop(); layout.stop(); app.remove(); };
});
