import { useEffect, useRef } from "preact/hooks";
import { button, setBridge } from "@helenite/ui-kit";
import "./strip.css";
import { useApi } from "../helenite/index.jsx";

/** "data from 31 Dec 2026", or that there is none yet. */
export const dataFrom = (date) => (date ? `data from ${new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T12:00`))}` : "no data brought over yet");

/** On top of the app once it is published as an artifact. */
export default function Strip({ link }) {
	const api = useApi();
	const slot = useRef(null);
	useEffect(() => {
		if (!link.url) return undefined;
		setBridge(api); // the kit's icons
		const open = button(slot.current, { variant: "icon", icon: "arrow-up-right", label: "Open the artifact", onClick: () => { api.workspace.openUrl(link.url); } });
		return () => open.el.remove();
	}, [api, link.url]);
	if (!link.url) return null;
	return (
		<div class="artifact-strip" role="note">
			<span>Copy of your artifact · {dataFrom(link.dataFrom)}</span>
			<span ref={slot} />
		</div>
	);
}
