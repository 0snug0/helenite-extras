// The find panel: a box, the count, previous, next and close, from the design system in place of CodeMirror's own.
import { closeSearchPanel, findNext, findPrevious, getSearchQuery, SearchQuery, setSearchQuery } from '@codemirror/search';
import type { EditorView, Panel } from '@codemirror/view';
import { ui } from 'helenite';
import { countText } from './files';

/** Counting stops here, so a common letter in a large file stays quick. */
const MAX_COUNT = 1000;

export function findPanel(view: EditorView): Panel {
  const dom = view.dom.ownerDocument.createElement('div');
  dom.className = 'code-files-find';
  dom.setAttribute('role', 'search');
  const input = ui.textInput(dom, {
    label: 'Find in file',
    placeholder: 'Find in file',
    value: getSearchQuery(view.state).search,
    onInput: (words) => {
      view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: words, literal: true })) });
      findFromHere(view);
    },
  });
  input.spellcheck = false;
  // CodeMirror focuses and selects this one when the panel is opened again.
  input.setAttribute('main-field', 'true');
  const count = ui.statusText(dom, '');
  count.classList.add('code-files-find-count');
  count.setAttribute('aria-live', 'polite');
  const step = (back: boolean) => (back ? findPrevious : findNext)(view);
  ui.button(dom, { variant: 'icon', icon: 'chevron-up', label: 'Previous match', onClick: () => step(true) });
  ui.button(dom, { variant: 'icon', icon: 'chevron-down', label: 'Next match', onClick: () => step(false) });
  ui.button(dom, { variant: 'icon', icon: 'x', label: 'Close', onClick: () => void closeSearchPanel(view) });

  dom.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      closeSearchPanel(view);
      view.focus();
    } else if (e.key === 'Enter' && e.target === input) step(e.shiftKey);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

  const draw = () => {
    const query = getSearchQuery(view.state);
    let total = 0;
    let at = 0;
    if (query.valid) {
      const { from, to } = view.state.selection.main;
      const cursor = query.getCursor(view.state);
      for (let next = cursor.next(); !next.done && total < MAX_COUNT; next = cursor.next()) {
        total++;
        if (next.value.from === from && next.value.to === to) at = total;
      }
    }
    const text = countText(input.value, at, total, MAX_COUNT);
    if (count.textContent !== text) count.textContent = text;
  };
  draw();
  return { dom, top: true, mount: () => input.select(), update: draw };
}

/** Selects the first match at or after the caret, so typing moves to what is being typed. */
function findFromHere(view: EditorView): void {
  const { from } = view.state.selection.main;
  view.dispatch({ selection: { anchor: from } });
  findNext(view);
}
