// The built app (Apps/Design System/view.js), the way Helenite loads it: one module with the kit bundled in. It mounts,
// draws every component, walks Back and Forward, and an embed reports nothing to a tab's history.
import { installObsidianDom } from "@helenite/ui-kit";
import { resolve } from "node:path";
import { beforeAll, expect, test, vi } from "vitest";
import { SECTIONS } from "../src/sections.generated.js";

const built = resolve(import.meta.dirname, "../../../Apps/Design System/view.js");
const settle = async () => {
	for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
};
let mount;
beforeAll(async () => {
	installObsidianDom(window);
	mount = (await import(/* @vite-ignore */ built)).default;
});

function host(view) {
	let navigate = () => {};
	const reports = [];
	const api = {
		view: { params: {}, placement: "tab", page: (p, o) => reports.push([p, Boolean(o?.replace)]), onNavigate: (fn) => ((navigate = fn), () => {}), ...view },
		store: { get: async () => undefined, set: async () => {} },
		ui: { notice: async () => {}, menu: async () => null, modal: async () => null },
	};
	return { api, reports, navigate: (p) => navigate(p) };
}

test("draws every component Back hands it, reporting each once, then the tokens page", async () => {
	const h = host();
	const errors = vi.spyOn(console, "error");
	const root = document.body.createDiv();
	const unmount = mount(root, h.api);
	await settle();
	expect(h.reports.at(-1)).toEqual([{ page: "components", section: SECTIONS[0].id }, true]);
	for (const s of SECTIONS) {
		h.reports.length = 0;
		h.navigate({ page: "components", section: s.id });
		await settle();
		expect(root.querySelector(`textarea[aria-label="Code for ${s.title}"]`)?.value, s.id).toBe(s.code);
		expect(root.querySelector(".ds-run-error"), s.id).toBeNull();
		// The app draws what Back hands it and reports exactly that, which the host does not add again.
		expect(h.reports, s.id).toEqual([[{ page: "components", section: s.id }, false]]);
	}
	h.navigate({ page: "tokens", section: "buttons" });
	await settle();
	expect(root.querySelector(".hel-tabs [aria-selected=true]")?.textContent).toBe("Tokens");
	// An entry in the contents is a screen change: it adds a step.
	h.navigate({ page: "components", section: "buttons" });
	await settle();
	h.reports.length = 0;
	root.querySelector('.ds-toc .hel-toc-item[data-id="tables"]').click();
	await settle();
	expect(h.reports).toEqual([[{ page: "components", section: "tables" }, false]]);
	expect(errors).not.toHaveBeenCalled();
	errors.mockRestore();
	unmount();
	expect(root.childElementCount).toBe(0);
	root.remove();
	// It draws every section in turn: more than the default 5 s on a loaded machine.
}, 30_000);

test("an embed draws the component its fence names and reports nothing", async () => {
	const page = vi.fn();
	const h = host({ params: { section: "tables" }, placement: "embed", page });
	const root = document.body.createDiv();
	const unmount = mount(root, h.api);
	await settle();
	expect(root.querySelector(".ds-demo .hel-card-title")?.textContent).toBe("Tables");
	expect(page).not.toHaveBeenCalled();
	unmount();
	root.remove();
});
