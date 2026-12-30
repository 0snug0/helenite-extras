// The app's own database, for Preact components.
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { useApi } from "./index.jsx";
import { watchData } from "./watch-data.js";

/**
 * `useData(read, deps)` -> { data, loading, error, refresh }: `const { data: items = [] } = useData(list)`. `read` is a
 * function of src/data/, called with `api.db`. It reads again after every change to the database, and when a value in
 * `deps` changes: `useData((db) => byYear(db, year), [year])`.
 */
export function useData(read, deps = []) {
	const { db } = useApi();
	const [state, setState] = useState({ data: undefined, loading: true, error: null });
	const again = useRef(null);
	useEffect(() => watchData(db, read, ({ refresh, ...next }) => {
		again.current = refresh;
		// While the first answer for new deps is on its way, what is on screen stays.
		setState((was) => (next.loading ? { ...was, loading: true } : next));
	}), [db, ...deps]); // eslint-disable-line
	const refresh = useCallback(() => again.current?.(), []);
	return { ...state, refresh };
}
