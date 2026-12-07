// The web entry: a header (logo, theme switch), the app mounted below it with a browser api, and a toast for the
// things only Helenite can do. The app is the same `mount(root, api)` Helenite imports from view.js.
import { button, setBridge } from "@helenite/ui-kit";
import mount from "../src/main.jsx";
import { createWebApi } from "./shim.js";
import logoLight from "./assets/helenite-logo.svg";
import logoDark from "./assets/helenite-logo-dark.svg";
import { applyScheme, chosenScheme, saveScheme } from "./theme.js";

const doc = document;
const make = (parent, tag, cls, text) => {
	const el = doc.createElement(tag);
	if (cls) el.className = cls;
	if (text) el.textContent = text;
	parent.append(el);
	return el;
};

let toast = null;
let toastTimer = 0;
function notice(text) {
	toast?.remove();
	toast = make(doc.body, "div", "hel-callout web-toast", text);
	toast.setAttribute("role", "status");
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => toast?.remove(), 4000);
}

const api = createWebApi({ appId: "helenite-docs", notice });
setBridge(api);
let scheme = applyScheme(chosenScheme());

const header = make(doc.body, "header", "web-header");
const logo = make(header, "img", "web-logo");
logo.alt = "Helenite";
const setLogo = () => { logo.src = scheme === "dark" ? logoDark : logoLight; };
setLogo();
make(header, "span", "web-spacer");
const switcher = make(header, "span", "hel-contents");
function drawSwitch() {
	switcher.replaceChildren();
	const next = scheme === "dark" ? "light" : "dark";
	const b = button(switcher, {
		variant: "icon",
		icon: scheme === "dark" ? "sun" : "moon",
		label: `Switch to ${next} theme`,
		onClick: () => {
			scheme = applyScheme(next);
			saveScheme(scheme);
			setLogo();
			drawSwitch();
		},
	});
	b.el.title = `Switch to ${next} theme`; // the tooltip: the host draws its own, a page uses the browser's
}
drawSwitch();

const root = make(doc.body, "main", "web-main");
const stop = mount(root, api);
addEventListener("pagehide", () => { stop(); api.dispose(); });
