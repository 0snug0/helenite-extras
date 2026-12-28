// The link button at the end of a `##` or `###` heading: it copies what shows that section elsewhere.
import { useContext } from "preact/hooks";
import { button, copyText } from "@helenite/ui-kit";
import { DocsContext } from "./context.js";
import { Part } from "./Part.jsx";

/**
 * What to copy for a section, and what to say: in Helenite the block that shows it in a note, on the web its address.
 * Null where the host gives neither.
 */
export function sectionLink(api, page, at) {
	if (api.view?.url) return { text: `${new URL(api.view.url({ page }), location.href)}#${at}`, done: "Copied" };
	if (!api.app?.id) return null;
	return { text: `\`\`\`helenite-app ${api.app.id} page=${page} at=${at}\n\`\`\`\n`, done: "Copied. Paste it in a note." };
}

export function SectionLink({ id }) {
	const { share } = useContext(DocsContext);
	if (!share) return null;
	return (
		<span class="hdocs-anchor">
			<Part draw={(el) => {
				button(el, { icon: "link", label: "Copy a link to this section", variant: "icon", onClick: () => { const link = share(id); if (link) return copyText(link.text, link.done); } });
			}} deps={[id]} />
		</span>
	);
}
