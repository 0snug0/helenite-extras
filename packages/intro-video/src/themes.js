// The themes the video runs through, as data: a hue for the surfaces and one for the accent. Each becomes an override
// of the base theme's ramp and accent, which every other colour follows. Slate is the one the video asks for; the rest follow in the list.

/** Lightness of each step of the base theme's ramp, per scheme. */
const RAMP = {
	dark: { "00": 9, "05": 11, 10: 13, 20: 15, 25: 17, 30: 22, 35: 28, 40: 36, 50: 58, 60: 68, 70: 82, 100: 96 },
	light: { "00": 98, "05": 97, 10: 95, 20: 92, 25: 90, 30: 86, 35: 78, 40: 62, 50: 46, 60: 38, 70: 30, 100: 12 },
};

export const THEMES = [
	{ id: "slate", name: "Slate", scheme: "dark", surface: [212, 16], accent: [204, 45, 70] },
	{ id: "paper", name: "Paper", scheme: "light", surface: [40, 45], accent: [22, 75, 42] },
	{ id: "ocean", name: "Ocean", scheme: "dark", surface: [205, 65], accent: [188, 85, 60] },
	{ id: "sakura", name: "Sakura", scheme: "light", surface: [340, 60], accent: [336, 70, 48] },
	{ id: "forest", name: "Forest", scheme: "dark", surface: [150, 35], accent: [130, 55, 62] },
	{ id: "amber", name: "Amber", scheme: "dark", surface: [28, 35], accent: [40, 95, 60] },
	{ id: "mint", name: "Mint", scheme: "light", surface: [165, 45], accent: [170, 80, 28] },
	{ id: "rose", name: "Rose", scheme: "dark", surface: [345, 35], accent: [350, 90, 70] },
	{ id: "sky", name: "Sky", scheme: "light", surface: [212, 70], accent: [220, 80, 50] },
	{ id: "violet", name: "Violet", scheme: "dark", surface: [265, 45], accent: [262, 90, 74] },
];

/** The body's classes that put a theme on. */
export const themeClass = ({ id, scheme }) => `${scheme === "light" ? "is-light " : ""}theme-run-${id}`;

/** The style sheet of every theme. */
export function themeCss() {
	return THEMES.map(({ id, scheme, surface: [h, s], accent }) => {
		const ramp = Object.entries(RAMP[scheme]).map(([step, l]) => `--color-base-${step}: hsl(${h}, ${s}%, ${l}%);`).join(" ");
		return `body.theme-run-${id} { ${ramp} --accent-h: ${accent[0]}; --accent-s: ${accent[1]}%; --accent-l: ${accent[2]}%; }`;
	}).join("\n");
}
