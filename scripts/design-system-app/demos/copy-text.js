// Copies through the host (a frame has no clipboard of its own) and says so in a notice; when it fails, the notice
// tells the user how to copy by hand. Resolves to true when it copied.
ui.button(el, { text: 'Copy link', icon: 'copy', onClick: () => ui.copyText('helenite://app/design-system') });
ui.button(el, { variant: 'icon', icon: 'copy', label: 'Copy token name', onClick: () => ui.copyText('--interactive-accent', 'Copied --interactive-accent') });
