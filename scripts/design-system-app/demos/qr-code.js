// Dark on white in every theme. Say beside it what it opens: the address, for someone who is already on the phone.
const beside = (text, options) => {
  const row = ui.toolbar(el, { label: options.label });
  ui.qrCode(row, options);
  ui.statusText(row, text);
};
const address = 'https://ana.helenite.app/reading-list';
beside(address, { text: address, label: 'Open Reading list on your phone' });
// A long text makes a finer code: give it more room.
const invitation = address + '?invite=' + 'k7Qw2Zr9'.repeat(18);
beside('An invitation, ' + invitation.length + ' characters', { text: invitation, label: 'Open the invitation on your phone', size: 240 });
