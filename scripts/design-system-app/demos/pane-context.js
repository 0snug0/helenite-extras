// Which pane a view is in, and whether it should draw its compact design: in a side panel, or narrower than
// compactBelow (default 400px). watchPane calls back when that changes; paneContext asks once. Drag the corner.
const box = el.createDiv({ attr: { style: 'resize: horizontal; overflow: auto; width: 520px; max-width: 100%; min-width: 200px' } });
const draw = (pane) => {
  box.empty();
  ui.keyValue(box, [
    { key: 'Region', value: pane.region },
    { key: 'Compact', value: pane.compact ? 'Yes' : 'No' },
    { key: 'Width', value: Math.round(pane.width) + 'px' },
  ]);
};
const watch = ui.watchPane(box, draw);
draw(ui.paneContext(box));
return () => watch.stop();
