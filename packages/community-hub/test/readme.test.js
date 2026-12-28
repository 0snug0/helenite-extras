// The README drawer: what it draws, and that text by strangers never becomes anything else.
import { describe, expect, it, vi } from "vitest";
import { setBridge } from "@helenite/ui-kit";
import { drawReadme, parse } from "../src/readme.js";

const opened = [];
setBridge({ workspace: { openUrl: (url) => opened.push(url) } });

function draw(text) {
	const el = document.createElement("div");
	const { shown, more } = parse(text);
	drawReadme(el, [...shown, ...more]);
	return el;
}
const tags = (el) => [...new Set([...el.querySelectorAll("*")].map((e) => e.localName))].sort();
const shownText = (text) => { const el = document.createElement("div"); drawReadme(el, parse(text).shown); return el.textContent; };

describe("a README on the Hub", () => {
	it("draws headings, paragraphs, lists, bold, code and https links", () => {
		const el = draw("# Name\n\nOpen **it `now`**,\nthen *wait*.\n\n## Use\n\n- One\n  continued\n  1. Inner\n- Two\n\n3. Three\n\n```sh\na  <b>\n\n# c\n```\n\nSee [the *guide*](https://example.com/a_(b) \"T\") or https://example.com/x.");
		expect(el.querySelector("h3").textContent).toBe("Use");
		expect(el.querySelector("p").innerHTML).toBe("Open <strong>it <code>now</code></strong>,\nthen wait.");
		expect([...el.querySelectorAll(":scope > ul > li > p")].map((p) => p.textContent)).toEqual(["One\ncontinued", "Two"]);
		expect(el.querySelector("ul ol").textContent).toBe("Inner");
		expect(el.querySelector(":scope > ol").start).toBe(3);
		expect(el.querySelector("pre").textContent).toBe("a  <b>\n\n# c");
		const links = [...el.querySelectorAll("a")];
		expect(links.map((a) => [a.textContent, a.href])).toEqual([["the guide", "https://example.com/a_(b)"], ["https://example.com/x", "https://example.com/x"]]);
		const click = new MouseEvent("click", { bubbles: true, cancelable: true });
		links[0].dispatchEvent(click);
		expect(click.defaultPrevented).toBe(true);
		expect(opened).toEqual(["https://example.com/a_(b)"]);
	});

	it("makes no element from HTML, a picture or a link that is not https", () => {
		const el = draw([
			"<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "![pic](https://example.com/p.png)", "[![badge](https://example.com/b.svg)](https://example.com)",
			"[click](javascript:alert(1)) [data](data:text/html,x) [http](http://example.com) [file](../other/README.md) <javascript:alert(1)>",
			"<a href=\"https://example.com\" onclick=\"alert(1)\">tagged</a>", "<iframe src=\"https://example.com\"></iframe>", "`<img src=x onerror=alert(1)>`", "<!-- hidden\n\n# Not this -->shown",
		].join("\n\n"));
		expect(tags(el)).toEqual(["code", "p"]);
		expect(el.querySelector("code").textContent).toBe("<img src=x onerror=alert(1)>");
		expect(el.textContent).toContain("click data http file");
		expect(el.textContent).toContain("tagged");
		expect(el.textContent).toContain("shown");
		expect(el.textContent).not.toMatch(/pic|badge|hidden|Not this/);
		expect([...el.querySelectorAll("*")].every((e) => e.attributes.length === 0)).toBe(true);
	});

	it("puts no link in a link", () => {
		const el = draw("[see https://one.example and [two](https://two.example)](https://three.example)");
		expect(el.querySelectorAll("a a").length).toBe(0);
		expect(el.querySelector("a").href).toBe("https://three.example/");
	});

	it("draws a table as a list with a line per row", () => {
		const el = draw("| Command | Key |\n| --- | --- |\n| Bold | `a|b` |\n| Link | none |\n\nAfter.");
		expect([...el.querySelectorAll("li")].map((l) => l.textContent)).toEqual(["Bold · a|b", "Link · none"]);
		expect(el.lastChild.textContent).toBe("After.");
	});

	it("leaves out the first title and all under Development, up to the next heading of its level", () => {
		const el = draw("# Name\n\nIntro.\n\n## Development\n\nsrc\n\n### Tests\n\nmore src\n\n## Limits\n\nNone.");
		expect(el.textContent).toBe("Intro.LimitsNone.");
		expect(parse("# Name\n\n## Development\n\nsrc")).toEqual({ shown: [], more: [] });
	});

	it("stops before the second heading, or a later one when nothing came before it", () => {
		expect(shownText("# Name\n\nIntro.\n\n## A\n\na\n\n## B\n\nb")).toBe("Intro.");
		expect(shownText("# Name\n\n## A\n\na\n\n## B\n\nb")).toBe("Aa");
		expect(parse("# Name\n\nIntro.").more).toEqual([]);
		for (const none of [undefined, null, "", "# Name", "<!-- x -->", 5]) expect(parse(none)).toEqual({ shown: [], more: [] });
	});

	it("draws a text made to be slow or endlessly nested, in time and not deep", () => {
		const now = performance.now();
		for (const part of ["[", "**a", "`a", "- ", "> ", "<a ", "![", "| ", "_a", "  - x\n", "[a](", "<!--", "# ", "* * "]) {
			const el = draw(part.repeat(Math.ceil(8000 / part.length)));
			let depth = 0;
			for (let e = el; e; e = e.lastElementChild) depth++;
			expect(depth, part).toBeLessThan(30);
		}
		expect(performance.now() - now).toBeLessThan(5000);
	});
});
vi.restoreAllMocks();
