// A page's picture: click it (or Enter, or Space) to see it large over the pane, with its caption (a Frame's, else its
// alt text) and Close. Escape closes it too, and focus goes back to the picture. A narrow pane shows it full size, to
// scroll over.
import { useEffect, useRef } from "preact/hooks";
import { button, frameDialog } from "@helenite/ui-kit";

/** Opens the picture inside `trigger` large and returns what closes it. */
function openPicture(trigger, onClosed) {
	const img = trigger.querySelector("img");
	const doc = trigger.ownerDocument;
	const caption = trigger.closest("[data-caption]")?.dataset.caption || img.alt;
	const app = trigger.closest(".hdocs-app");
	let dialog = null;
	const close = (refocus = true) => {
		if (!dialog) return;
		dialog.destroy();
		dialog = null;
		app?.removeAttribute("inert");
		onClosed();
		if (refocus) trigger.focus({ preventScroll: true });
	};
	dialog = frameDialog({ label: caption || "Picture", onClose: () => close() });
	dialog.el.classList.add("hdocs-zoom-dialog");
	const head = dialog.modal.insertBefore(doc.createElement("div"), dialog.body);
	head.className = "hdocs-zoom-head";
	head.appendChild(doc.createElement("span")).textContent = caption;
	const shut = button(head, { icon: "x", label: "Close", variant: "icon", onClick: () => close() }).el;
	const large = dialog.body.appendChild(doc.createElement("img"));
	large.src = img.src;
	large.alt = img.alt;
	// The arrow keys scroll over a picture larger than the pane.
	dialog.body.tabIndex = 0;
	// Tab stays between Close and the picture.
	const stops = [shut, dialog.body];
	dialog.el.addEventListener("keydown", (e) => {
		if (e.key !== "Tab") return;
		e.preventDefault();
		const at = stops.indexOf(doc.activeElement);
		stops[(at + (e.shiftKey ? stops.length - 1 : 1)) % stops.length].focus();
	});
	app?.setAttribute("inert", "");
	shut.focus();
	return close;
}

/** `<img>` and `![alt](src)`: the picture, which opens large. A picture that is a link only follows its link. */
export function Picture(props) {
	const close = useRef(null);
	// Leaving the page (Back, a link) takes the large picture with it.
	useEffect(() => () => close.current?.(false), []);
	const open = (e) => {
		const trigger = e.currentTarget;
		if (close.current || trigger.closest("a")) return;
		e.preventDefault();
		close.current = openPicture(trigger, () => { close.current = null; });
	};
	const onKeyDown = (e) => { if (e.key === "Enter" || e.key === " ") open(e); };
	return (
		<span class="hdocs-zoom" role="button" tabIndex={0} title="Show larger" aria-label={props.alt ? `Show larger: ${props.alt}` : "Show larger"} onClick={open} onKeyDown={onKeyDown}>
			<img {...props} />
		</span>
	);
}
