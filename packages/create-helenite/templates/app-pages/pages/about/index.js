// About page: shows how pages talk to each other. See ../home/index.js for what ctx holds.
//   ctx.go("home")                navigate, optionally with params: ctx.go("about", { from: "home" })
//   ctx.params                    the params of the current visit, e.g. { from: "home" }; {} when there are none
//   ctx.onParams(cb)              the page is kept alive while hidden, so a second visit does NOT remount it:
//                                 it calls cb(params) instead. Listen here to react to a new deep link.
// A deep link (a note's `helenite-app <id> page=about from=note`, openApp(id, { params })) arrives the same way, so a page must
// treat its params as read-only: show or focus something, never change data because a link says so.
// There is no Back button here: every page is reported to the tab, and the tab's own Back and Forward walk them.
import { button, sectionHeading, statusText, toolbar } from "../../ui-kit.js";

export default async function mount(host, ctx) {
	// hel-page is the design system's page spacing, so a page needs no CSS of its own.
	const root = host.createDiv({ cls: "hel-page" });
	sectionHeading(root, { title: "About", level: 1 });
	const from = statusText(root, "");
	const draw = (params) => { from.textContent = params.from ? `You came here from ${params.from}.` : "You opened this page directly."; };
	draw(ctx.params);
	const off = ctx.onParams(draw);
	const actions = toolbar(root, { label: "About" });
	button(actions, { text: "Home", variant: "primary", onClick: () => ctx.go("home") });
	return () => { off(); root.remove(); };
}
