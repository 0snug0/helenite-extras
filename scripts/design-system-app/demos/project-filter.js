// Keeps no state: draw it again with the new value. In an app, keep the value in the page (api.view.page).
const filter = ui.toolbar(el, { label: 'Which projects' });
const draw = (value) => {
  filter.replaceChildren();
  ui.projectFilter(filter, { project: 'Garden', value, onChange: draw });
};
draw('this');
// a long name is cut; the tooltip says it whole
ui.projectFilter(el, { project: 'Allotment and garden planning 2027', value: 'this', onChange: () => {} });
ui.projectFilter(el, { readOnly: true }); // a page that always covers every project
