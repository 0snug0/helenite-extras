// Gmail and Slack logos as inline SVG, for the first column of the drafts table. A chat label that is not Slack
// has no logo here, so the caller falls back to a text badge.
const svg = (label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-label="${label}" width="18" height="18">${body}</svg>`;

const GMAIL = svg("Gmail",
	'<path fill="#4285F4" d="M1.636 21h3.819v-9.273L0 7.636v11.727C0 20.267.733 21 1.636 21z"/>' +
	'<path fill="#34A853" d="M18.545 21h3.819c.903 0 1.636-.733 1.636-1.636V7.636l-5.455 4.091z"/>' +
	'<path fill="#FBBC04" d="M18.545 4.636v7.091L24 7.636V5.455c0-2.023-2.309-3.178-3.927-1.964z"/>' +
	'<path fill="#EA4335" d="M5.455 11.727V4.636L12 9.545l6.545-4.909v7.091L12 16.636z"/>' +
	'<path fill="#C5221F" d="M0 5.455v2.181l5.455 4.091V4.636L3.927 3.491C2.309 2.277 0 3.432 0 5.455z"/>');

const SLACK = svg("Slack",
	'<path fill="#E01E5A" d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z"/>' +
	'<path fill="#36C5F0" d="M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z"/>' +
	'<path fill="#2EB67D" d="M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z"/>' +
	'<path fill="#ECB22E" d="M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/>');

/** Draws the logo for a draft's kind into `td`; returns false when there is none (caller shows a text badge). */
export function brandIcon(td, kind, chatLabel) {
	const markup = kind === "email" ? GMAIL : /^slack$/i.test(chatLabel) ? SLACK : "";
	if (!markup) return false;
	const span = td.ownerDocument.createElement("span");
	span.className = "home-brand";
	span.innerHTML = markup;
	td.append(span);
	return true;
}
