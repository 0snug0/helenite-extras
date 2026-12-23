// The theme's colours and font as Mermaid's variables, read from the page each time a diagram is drawn.
import type { ThemeVariables } from './engine';

const COLOURS: Record<string, string> = {
  background: '--background-primary',
  primaryColor: '--background-secondary',
  primaryTextColor: '--text-normal',
  primaryBorderColor: '--text-faint',
  secondaryColor: '--background-secondary',
  tertiaryColor: '--background-primary-alt',
  lineColor: '--text-muted',
  textColor: '--text-normal',
  titleColor: '--text-normal',
  edgeLabelBackground: '--background-primary',
  flowchartEdgeLabelColor: '--text-muted',
  clusterBkg: '--background-primary-alt',
  clusterBorder: '--background-modifier-border',
  noteBkgColor: '--background-primary-alt',
  noteBorderColor: '--background-modifier-border',
  noteTextColor: '--text-normal',
  signalColor: '--text-muted',
  signalTextColor: '--text-normal',
  actorLineColor: '--text-faint',
  pieStrokeColor: '--background-primary',
  pieOuterStrokeColor: '--background-primary',
};
/** For the kinds that tell things apart by colour, such as a pie or a mindmap. */
const SERIES = ['blue', 'orange', 'green', 'purple', 'red', 'cyan', 'yellow', 'pink'].map((name) => `--color-${name}`);
/** Boxes sized for the small text, so a flow of a few steps fits a note. */
const SPACING = { nodePaddingX: '16', nodePaddingY: '10' };

export function readTheme(doc: Document): ThemeVariables {
  const view = doc.defaultView!;
  const probe = doc.body.appendChild(doc.createElement('span'));
  probe.style.display = 'none';
  const style = view.getComputedStyle(probe);
  const paint = painter(doc);
  const colour = (variable: string): string => {
    probe.style.color = `var(${variable})`;
    return paint(style.color);
  };
  try {
    paint.under(colour('--background-primary'));
    const variables: ThemeVariables = { darkMode: doc.body.classList.contains('theme-dark'), ...SPACING };
    for (const [name, variable] of Object.entries(COLOURS)) variables[name] = colour(variable);
    const series = SERIES.map(colour);
    const inks = [String(variables.primaryTextColor), String(variables.background)];
    const labels = series.map((fill) => readable(fill, inks));
    for (const name of ['cScale', 'cScaleInv', 'git', 'seriesColorArray']) variables[name] = series;
    for (const name of ['cScaleLabel', 'gitBranchLabel']) variables[name] = labels;
    probe.style.fontFamily = 'var(--font-interface)';
    probe.style.fontSize = 'var(--font-ui-small)';
    variables.fontFamily = fontNames(style.fontFamily);
    variables.fontSize = style.fontSize;
    return variables;
  } finally {
    probe.remove();
  }
}

/** The one of `inks` that stands out most on `fill`. All are `#rrggbb`. */
export function readable(fill: string, inks: string[]): string {
  const light = (colour: string): number => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const part = parseInt(colour.slice(at, at + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const contrast = (ink: string): number => Math.max(light(ink) / light(fill), light(fill) / light(ink));
  return inks.reduce((best, ink) => (contrast(ink) > contrast(best) ? ink : best));
}

/** A theme that sets no font leaves `??` in the list, for which Mermaid drops all of it. */
export function fontNames(list: string): string {
  return list.split(',').map((name) => name.trim()).filter((name) => /^(["']?)[\p{L}\p{N} _.-]+\1$/u.test(name)).join(', ') || 'sans-serif';
}

/** Any CSS colour as `#rrggbb`, as Mermaid reads few of the ways to write one. A see-through colour is laid on `under`. */
function painter(doc: Document) {
  const canvas = doc.createElement('canvas');
  canvas.width = canvas.height = 1;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  let base = '';
  const paint = (colour: string): string => {
    for (const fill of [base, colour]) {
      if (!fill) continue;
      pen.fillStyle = fill;
      pen.fillRect(0, 0, 1, 1);
    }
    return `#${Array.from(pen.getImageData(0, 0, 1, 1).data.slice(0, 3), (n) => n.toString(16).padStart(2, '0')).join('')}`;
  };
  paint.under = (colour: string) => void (base = colour);
  return paint;
}
