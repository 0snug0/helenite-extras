// What a change did to some text. + and − say it as well as the colour; a gap stands for unchanged lines left out.
ui.diff(el, [
  { kind: 'gap', count: 12 },
  { kind: 'same', text: 'Friday: drive up, stop for lunch at the mill' },
  { kind: 'removed', text: 'Saturday: the long walk, back by four' },
  { kind: 'removed', text: 'Sunday: market, then home' },
  { kind: 'added', text: 'Saturday: rain is likely, so the museum first, then the covered market, and the walk only if it has cleared by three' },
  { kind: 'same', text: '' },
  { kind: 'same', text: '    an indented line keeps its spaces' },
], { label: 'Changes to the plan' });
// A long one is drawn in parts: limit lines at first (200 unless you say), then as many again from the button.
const log = Array.from({ length: 12 }, (_, i) => ({ kind: 'added', text: 'Entry ' + (i + 1) }));
ui.diff(ui.card(el, { title: 'Harbour log' }).body, log, { limit: 5 });
