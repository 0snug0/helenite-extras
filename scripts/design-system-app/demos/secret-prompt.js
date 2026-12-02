// A secret is typed only into the host's own prompt, never into a form an app draws. The app never sees the value:
// it uses it as {{secret:NAME}} in api.net.fetch. The name must be among app.md's secrets; this app declares none.
ui.button(el, { text: 'Set API key', icon: 'key', onClick: async () => {
  try {
    await ui.promptSecret('WEATHER_API_KEY');
  } catch (e) {
    ui.notice('Could not ask for the key: ' + (e?.message ?? e), { kind: 'error' });
  }
} });
