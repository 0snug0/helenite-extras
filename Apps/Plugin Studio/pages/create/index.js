// Create: the slot for making a plugin, an app or a theme from a template (HELENITE-233). Until then it points at the
// guides that show create-helenite, which makes all three from the command line today.
import * as kit from "../../ui-kit.js";

export default function mount(host, ctx) {
	kit.setBridge(ctx.api);
	const page = host.ownerDocument.createElement("div");
	page.className = "hel-page";
	host.appendChild(page);
	kit.sectionHeading(page, { title: "Create", level: 1 });
	kit.emptyState(page, "Make a plugin, a vault app or a theme from a template that already uses the design system. Coming in a later update; create-helenite makes all three from the command line today.");
	const bar = kit.toolbar(page, { label: "Create" });
	kit.button(bar, { text: "Scaffold a plugin", variant: "primary", onClick: () => ctx.go("guides", { guide: "getting-started" }) });
	kit.button(bar, { text: "Scaffold a vault app", onClick: () => ctx.go("guides", { guide: "vault-apps" }) });
	kit.button(bar, { text: "Scaffold a theme", onClick: () => ctx.go("guides", { guide: "themes" }) });
	return () => page.remove();
}
