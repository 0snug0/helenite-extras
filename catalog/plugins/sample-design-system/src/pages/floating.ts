// ui.floatingButton: a tab on the bottom edge of the view, with a small conversation in its panel. ui.floatingBox: a note
// written beside the page, minimized to a tab of its own.
import { ui, type FloatingBoxHandle, type FloatingPeek } from 'helenite';
import type SampleDesignSystemPlugin from '../main';

/** Puts the tab over `host` and its controls in `el`. Returns what removes it. */
export function drawFloating(el: HTMLElement, plugin: SampleDesignSystemPlugin, host: HTMLElement): () => void {
  // A part newer than the app it runs in is not there: leave its section out rather than break the page.
  if (!ui.floatingButton) return () => {};
  let peek: FloatingPeek | null = null;
  const closePeek = () => {
    peek?.close();
    peek = null;
  };
  const orb = ui.floatingButton(host, {
    state: { reply: true },
    size: plugin.data.panelSize,
    onResize: (size) => {
      plugin.data.panelSize = size;
      void plugin.save();
    },
    at: plugin.data.tabAt,
    onMove: (at) => {
      plugin.data.tabAt = at;
      void plugin.save();
    },
    // Opening it reads the reply.
    onToggle: (open) => {
      if (!open) return;
      closePeek();
      orb.setState({});
    },
  });
  orb.panel.title({ text: 'Reading list', tone: 'accent', statusLabel: 'Open' });
  const talk = ui.chat(orb.panel.body);
  const say = (text: string) => ui.threadText(talk.message({ side: 'end' }).body, text);
  ui.threadText(talk.message({ author: 'Ada', icon: 'user' }).body, 'Should this go in the archive?');
  ui.button(orb.panel.actions, { variant: 'icon', icon: 'check', label: 'Mark as done', onClick: () => void ui.notice('Done') });
  ui.composer(orb.panel.foot, { layout: 'card', submitIcon: 'arrow-up', placeholder: 'Reply…', onSubmit: (text) => void say(text) });

  const controls = ui.toolbar(ui.settings.section(el, 'Floating button'), { label: 'Floating button' });
  ui.button(controls, {
    text: 'Peek',
    onClick: () => {
      orb.setOpen(false);
      const shown = orb.peek({ title: 'Reading list', tone: 'accent', statusLabel: 'Open', text: 'Should this go in the archive?', onClick: () => orb.setOpen(true) });
      peek = shown;
      ui.button(shown.head, { variant: 'icon', icon: 'x', label: 'Dismiss', onClick: closePeek });
      ui.button(shown.picks, {
        text: 'Not yet',
        onClick: () => {
          say('Not yet.');
          orb.setOpen(true);
        },
      });
    },
  });
  let box: FloatingBoxHandle | null = null;
  if (ui.floatingBox)
    ui.button(controls, {
      text: 'Floating box',
      onClick: () => {
        // One at a time: the button brings back the one that is there.
        if (box) return box.restore();
        box = ui.floatingBox(host, { title: 'New note', icon: 'notebook-pen', onClose: () => (box = null) });
        ui.composer(box.body, { layout: 'card', submitIcon: 'arrow-up', placeholder: 'Write while you look at the page', onSubmit: () => box?.close() });
        box.restore();
      },
    });
  return () => {
    box?.close();
    orb.destroy();
  };
}
