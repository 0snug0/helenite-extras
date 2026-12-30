import { useEffect, useRef, useState } from "preact/hooks";
import "./list.css";
import { add, list } from "./data/items.js";
import { dayLabel } from "./dates.js";
import { useApi } from "./helenite/index.jsx";
import { useData } from "./helenite/db.jsx";

export default function App() {
	const { data: items = [], loading, error } = useData(list);
	const [adding, setAdding] = useState(false);
	return (
		<div class="app">
			<div class="app-line is-between">
				<h1>{{{nameJs}}}</h1>
				{/* hel-ignore control: the plain starter has no parts; --design-system modern, or @helenite/ui-kit, brings them */}
				<button class="primary" aria-label="Add" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon d="M5 12h14M12 5v14" /></button>
			</div>
			{adding && <AddLine onClose={() => setAdding(false)} />}
			{error && <p>Could not read the list: {String(error.message ?? error)}</p>}
			{loading && !items.length && <p class="muted">Loading…</p>}
			{!loading && !error && !items.length && <p class="muted">Nothing here yet. Press + to add the first one.</p>}
			{items.length > 0 && <ul class="app-list">{items.map((item) => <li class="app-line is-between" key={item.id}><span class="app-text">{item.title}</span><span class="muted">{dayLabel(item.created_at)}</span></li>)}</ul>}
		</div>
	);
}

/** The line under the title: Enter saves it, Esc closes it. */
function AddLine({ onClose }) {
	const { db } = useApi();
	const form = useRef(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState(null);
	useEffect(() => { form.current.elements[0].focus(); }, []);
	const save = async (e) => {
		e.preventDefault();
		const title = form.current.elements[0].value.trim();
		if (!title || saving) return;
		setSaving(true);
		try { await add(db, title); onClose(); }
		catch (err) { setError(err); setSaving(false); }
	};
	return (
		<form ref={form} onSubmit={save} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
			<div class="app-line">
				{/* hel-ignore control: the plain starter has no parts */}
				<input type="text" placeholder="Title" aria-label="Title" />
				{/* hel-ignore control: the plain starter has no parts */}
				<button type="submit" aria-label="Save" disabled={saving}><Icon d="M20 6 9 17l-5-5" /></button>
			</div>
			{error && <p>Could not save it: {String(error.message ?? error)}</p>}
		</form>
	);
}

/** A Lucide icon, from its path. */
const Icon = ({ d }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={d} /></svg>;
