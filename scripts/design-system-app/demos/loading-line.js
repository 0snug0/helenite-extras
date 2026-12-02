// A view that redraws while it waits makes one loading line and draws it on every redraw. Its short delay runs from
// when the wait began, so frequent redraws cannot keep it hidden. clear() says the wait is over.
const line = ui.loadingLine();
const box = el.createDiv();
let ticks = 0;
const timer = setInterval(() => {
  box.empty();
  if (++ticks < 8) line.draw(box, 'Indexing notes…', { progress: ticks / 8 });
  else {
    line.clear();
    ui.statusText(box, 'Indexed 1,204 notes', 'success');
    clearInterval(timer);
  }
}, 400);
return () => clearInterval(timer); // a demo may return its cleanup
