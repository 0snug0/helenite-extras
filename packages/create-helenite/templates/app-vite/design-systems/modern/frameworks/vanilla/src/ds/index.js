// The "modern" design system, vanilla flavour: functions that return DOM elements with the .ds-* classes of modern.css.
import { ICONS } from "./icons.js";

const cx = (...parts) => parts.filter(Boolean).join(" ");

/** h("div", { class: "x", onClick }, child, "text"): a tiny element builder; children may be nodes or strings. */
export function h(tag, props = {}, ...children) {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(props ?? {})) {
		if (v == null || v === false) continue;
		if (k === "class") el.className = v;
		else if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
		else if (k in el) el[k] = v;
		else el.setAttribute(k, v === true ? "" : v);
	}
	el.append(...children.flat().filter((c) => c != null && c !== false));
	return el;
}

export const Stack = (children, c) => h("div", { class: cx("ds-stack", c) }, children);
/** `between` puts the last child at the far end; `nowrap` keeps one line however narrow the pane is. */
export const Row = (children, { between, nowrap, class: c } = {}) => h("div", { class: cx("ds-row", between && "is-between", nowrap && "is-nowrap", c) }, children);
/** Responsive columns: as many as fit, each at least `min` wide (a CSS length, default 14rem). */
export const Grid = (children, { min } = {}) => h("div", { class: "ds-grid", style: min ? `--ds-min: ${min}` : null }, children);
export const Title = (text) => h("h1", { class: "ds-title" }, text);
export const Muted = (text) => h("p", { class: "ds-muted" }, text);
export const Card = (children, { title, class: c } = {}) => h("section", { class: cx("ds-card", c) }, title && h("div", { class: "ds-card-header" }, title), h("div", { class: "ds-card-body" }, children));
/** size: "md" | "sm" | "icon" (an Icon as the label, and an aria-label that says what it does). */
export const Button = (label, { variant = "default", size = "md", onClick, class: c, ...p } = {}) =>
	// hel-ignore control: the Modern design system draws its own parts
	h("button", { type: "button", class: cx("ds-button", variant !== "default" && `is-${variant}`, size !== "md" && `is-${size}`, c), onClick, ...p }, label);
/** An icon of icons.js, drawn in the text colour. */
export function Icon(name) {
	const el = document.createElement("span");
	el.innerHTML = `<svg class="ds-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}" /></svg>`;
	return el.firstChild;
}
// hel-ignore control: the Modern design system draws its own parts
export const Input = (props = {}) => h("input", { ...props, class: cx("ds-input", props.class) });
export const Badge = (text, { tone = "default" } = {}) => h("span", { class: cx("ds-badge", tone !== "default" && `is-${tone}`) }, text);
export const Stat = (label, value) => h("div", { class: "ds-stat" }, h("span", { class: "ds-stat-value" }, value), h("span", { class: "ds-stat-label" }, label));
export const List = (items) => h("ul", { class: "ds-list" }, items);
/** With `meta` (a date, a count) the row is one line: the text is cut when it does not fit, and `meta` stays at the right. */
export const ListItem = (children, { meta, onClick } = {}) => h("li", { class: cx("ds-list-item", onClick && "is-clickable"), onClick },
	meta == null ? children : [h("span", { class: "ds-list-text" }, children), h("span", { class: "ds-list-meta" }, meta)]);
export const EmptyState = (title, text) => h("div", { class: "ds-empty" }, h("span", { class: "ds-empty-title" }, title), text);

/** tabs: [{ id, label }]. Returns the element; `onChange(id)` fires on a click and the chosen tab is re-marked. */
export function Tabs(tabs, value, onChange) {
	const el = h("div", { class: "ds-tabs", role: "tablist" });
	// hel-ignore control: the Modern design system draws its own parts
	const paint = (v) => el.replaceChildren(...tabs.map((t) => h("button", { type: "button", role: "tab", class: "ds-tab", "aria-selected": t.id === v ? "true" : "false", onClick: () => { paint(t.id); onChange(t.id); } }, t.label)));
	paint(value);
	return el;
}
