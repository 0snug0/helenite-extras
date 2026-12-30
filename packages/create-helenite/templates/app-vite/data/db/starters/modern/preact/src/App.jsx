import { useEffect, useRef, useState } from "preact/hooks";
import { add, list } from "./data/items.js";
import { dayLabel } from "./dates.js";
import { useApi } from "./helenite/index.jsx";
import { useData } from "./helenite/db.jsx";
import { Badge, Button, Card, EmptyState, Icon, Input, List, ListItem, Muted, Row, Stack, Title } from "./ds/index.jsx";

export default function App() {
	const { data: items = [], loading, error } = useData(list);
	const [adding, setAdding] = useState(false);
	return (
		<div class="app">
			<Stack>
				<Row between nowrap>
					<Title>{{{nameJs}}}</Title>
					<Button variant="primary" size="icon" aria-label="Add" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon name="plus" /></Button>
				</Row>
				{adding && <AddLine onClose={() => setAdding(false)} />}
				{error && <Failed what="Could not read the list" error={error} />}
				{loading && !items.length && <Muted>Loading…</Muted>}
				{!loading && !error && !items.length && <EmptyState title="Nothing here yet">Press + to add the first one.</EmptyState>}
				{items.length > 0 && <List>{items.map((item) => <ListItem key={item.id} meta={dayLabel(item.created_at)}>{item.title}</ListItem>)}</List>}
			</Stack>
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
			<Row nowrap>
				<Input placeholder="Title" aria-label="Title" />
				<Button type="submit" size="icon" aria-label="Save" disabled={saving}><Icon name="check" /></Button>
			</Row>
			{error && <Failed what="Could not save it" error={error} />}
		</form>
	);
}

const Failed = ({ what, error }) => <Card><Badge tone="danger">Error</Badge> {what}: {String(error.message ?? error)}</Card>;
