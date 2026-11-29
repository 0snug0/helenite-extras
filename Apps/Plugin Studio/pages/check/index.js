// Check: the slot for design-system checks of a plugin, app or theme (HELENITE-234): CSS a part covers, hard-coded
// colours, hand-built controls. Until then it points at the rules those checks will apply.
import * as kit from "../../ui-kit.js";

export default function mount(host, ctx) {
	kit.setBridge(ctx.api);
	const page = host.ownerDocument.createElement("div");
	page.className = "hel-page";
	host.appendChild(page);
	kit.sectionHeading(page, { title: "Check", level: 1 });
	kit.emptyState(page, "Check a plugin, a vault app or a theme against the design system: CSS a part already covers, hard-coded colours, controls built by hand. Coming in a later update.");
	const bar = kit.toolbar(page, { label: "Check" });
	kit.button(bar, { text: "Which part for what", variant: "primary", onClick: () => ctx.go("guides", { guide: "design-system", section: "which-part-for-what" }) });
	kit.button(bar, { text: "Theme variables", onClick: () => ctx.go("guides", { guide: "themes", section: "variables" }) });
	return () => page.remove();
}
