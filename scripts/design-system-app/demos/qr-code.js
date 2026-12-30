// Dark on white in every theme. The address goes beside it, for someone who is already on the phone.
const pair = (address, options) => {
  const row = ui.toolbar(el, { label: address });
  ui.qrCode(row, { text: address, ...options });
  ui.statusText(row, address);
};
pair('https://ana.helenite.app/reading-list', { label: 'Open Reading list on your phone' });
// A long text makes a finer code: give it more room.
pair('https://ana.helenite.app/reading-list?invite=' + 'k7Qw2Zr9'.repeat(18), { label: 'Open the invitation on your phone', size: 240 });
