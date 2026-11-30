el.append(ui.picker({
  label: 'Release', searchable: true, value: 'b',
  options: [
    { value: 'a', label: 'Version 1.0', detail: 'January' },
    { value: 'b', label: 'Version 1.1', detail: 'March' },
    { value: 'c', label: 'Version 2.0', detail: 'Not released', disabled: true },
  ],
  onChange: (v) => {},
}).el);
