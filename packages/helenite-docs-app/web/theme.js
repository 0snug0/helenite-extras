// Light and dark for the web page. In Helenite the host forwards the theme's variables and a body class; here the base
// theme's own `.theme-light` / `.theme-dark` rules (@helenite/base-theme, 02-colors.css) set them, so all this does is
// pick the class: the reader's choice if they made one, else the system setting.

const KEY = "helenite-web:scheme";

export function chosenScheme(win = window) {
	let saved = null;
	try { saved = win.localStorage.getItem(KEY); } catch { /* blocked */ }
	if (saved === "light" || saved === "dark") return saved;
	return win.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyScheme(scheme, win = window) {
	const body = win.document.body;
	body.classList.remove("theme-light", "theme-dark");
	body.classList.add(`theme-${scheme}`);
	win.document.documentElement.style.colorScheme = scheme;
	return scheme;
}

export function saveScheme(scheme, win = window) {
	try { win.localStorage.setItem(KEY, scheme); } catch { /* blocked: lasts until reload */ }
}
