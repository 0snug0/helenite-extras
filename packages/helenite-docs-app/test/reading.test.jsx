// What a reader can do with a page: see a picture large, and copy a link to a section.
import { render } from "preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setBridge } from "@helenite/ui-kit";
import Docs from "../../create-helenite/templates/app-docs/src/docs/Docs.jsx";
import { navigationOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";

const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const navigation = navigationOf({ name: "Sample", navigation: { pages: ["guides/a"] } });
const Content = ({ components }) => (
	<>
		<components.h2>Read the board</components.h2>
		<components.Frame caption="The board with its four lanes.">
			<components.img src="data:image/png;base64,AA==" alt="Four lanes" />
		</components.Frame>
		<components.img src="data:image/png;base64,AA==" alt="No caption here" />
		<components.a href="https://example.com"><components.img src="data:image/png;base64,AA==" alt="Linked" /></components.a>
	</>
);
const site = { navigation, redirects: {}, pages: [{ path: "guides/a", title: "A", description: "", headings: [], sections: [], linkedFrom: [], Content }] };

let root = null;
afterEach(() => { render(null, root); root.remove(); root = null; document.body.replaceChildren(); setBridge(null); });

async function draw(api = {}) {
	const copied = [];
	setBridge({ ui: { copy: async (t) => copied.push(t), notice: vi.fn() } });
	root = document.body.appendChild(document.createElement("div"));
	render(<Docs api={{ workspace: { openUrl: () => {} }, ...api }} site={site} route={{ page: "guides/a" }} go={() => {}} format="full" />, root);
	await flush();
	return copied;
}
const zoom = (alt) => document.querySelector(`.hdocs-zoom[aria-label="Show larger: ${alt}"]`);
const dialog = () => document.querySelector(".hdocs-zoom-dialog");
const press = (el, key) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

describe("the large picture", () => {
	it("opens on a click with the caption and Close focused, and Close gives focus back", async () => {
		await draw();
		zoom("Four lanes").click();
		expect(dialog().querySelector(".hdocs-zoom-head span").textContent).toBe("The board with its four lanes.");
		expect(document.activeElement.getAttribute("aria-label")).toBe("Close");
		expect(document.querySelector(".hdocs-app").hasAttribute("inert")).toBe(true);
		document.activeElement.click();
		expect(dialog()).toBeNull();
		expect(document.querySelector(".hdocs-app").hasAttribute("inert")).toBe(false);
		expect(document.activeElement).toBe(zoom("Four lanes"));
	});

	it("opens on Enter and closes on Escape, with the alt text where there is no caption", async () => {
		await draw();
		press(zoom("No caption here"), "Enter");
		expect(dialog().querySelector(".hdocs-zoom-head span").textContent).toBe("No caption here");
		press(document.activeElement, "Tab");
		expect(document.activeElement).toBe(dialog().querySelector(".modal-content"));
		press(document.activeElement, "Escape");
		expect(dialog()).toBeNull();
		expect(document.activeElement).toBe(zoom("No caption here"));
	});

	it("leaves a picture that is a link alone, and goes away with its page", async () => {
		await draw();
		zoom("Linked").click();
		expect(dialog()).toBeNull();
		zoom("Four lanes").click();
		render(null, root);
		expect(dialog()).toBeNull();
	});
});

describe("a section's link", () => {
	const button = () => document.querySelector('h2 [aria-label="Copy a link to this section"]');

	it("copies the block that shows the section, and leaves the heading as it was", async () => {
		const copied = await draw({ app: { id: "helenite-docs" } });
		const h2 = document.querySelector("h2");
		expect(h2.id).toBe("read-the-board");
		expect(h2.textContent).toBe("Read the board");
		button().click();
		await flush();
		expect(copied).toEqual(["```helenite-app helenite-docs page=guides/a at=read-the-board\n```\n"]);
	});

	it("copies the section's address on the web", async () => {
		const copied = await draw({ app: { id: "helenite-docs" }, view: { url: ({ page }) => `/docs/${page}/` } });
		button().click();
		await flush();
		expect(copied).toEqual([`${new URL("/docs/guides/a/", location.href)}#read-the-board`]);
	});
});

describe("a section in a note", () => {
	it("scrolls in a box of its own, and nothing else does", async () => {
		await draw({ view: { placement: "tab" } });
		expect(document.querySelector(".hdocs-window")).toBeNull();
		render(null, root);
		setBridge({ ui: { copy: async () => {}, notice: vi.fn() } });
		render(<Docs api={{ workspace: {}, view: { placement: "embed" } }} site={site} route={{ page: "guides/a", at: "read-the-board" }} go={() => {}} format="wide" />, root);
		await flush();
		expect(document.querySelector(".hdocs-window > .hdocs-app h2#read-the-board")).toBeTruthy();
	});
});
