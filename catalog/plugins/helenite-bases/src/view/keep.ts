// Where a base was scrolled to and which cell had the focus, put back after it is drawn again.

export function keepPlace(root: HTMLElement, body: HTMLElement): () => void {
  const lanes = () => Array.from(body.querySelectorAll<HTMLElement>('.hel-board-list'));
  const { scrollTop, scrollLeft } = body;
  const tops = lanes().map((l) => l.scrollTop);
  const across = body.querySelector('.hel-board')?.scrollLeft ?? 0;
  const cell = (root.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('td[data-col]');
  const row = cell && body.contains(cell) ? cell.closest('tr')?.dataset.row : undefined;
  const col = cell?.dataset.col;
  return () => {
    body.scrollTop = scrollTop;
    body.scrollLeft = scrollLeft;
    lanes().forEach((l, i) => (l.scrollTop = tops[i] ?? 0));
    const board = body.querySelector('.hel-board');
    if (board) board.scrollLeft = across;
    if (!row || !col) return;
    const to = body.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(row)}"] td[data-col="${CSS.escape(col)}"]`);
    (to?.tabIndex === 0 ? to : to?.querySelector<HTMLElement>('button, [tabindex]'))?.focus({ preventScroll: true });
  };
}
