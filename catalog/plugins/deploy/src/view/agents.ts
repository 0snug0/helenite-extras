// How agents get at a provider themselves, and the skill that tells them what to leave alone. Nothing is set up from here:
// the user runs the command, and the skill is written when they ask.
import { Setting } from 'obsidian';
import { ui } from 'helenite';
import type { Screen } from './view';

export function drawAgents(body: HTMLElement, s: Screen, id: string): void {
  const p = s.deploys.providers.find((x) => x.id === id);
  if (!p?.agents) return void ui.errorState(body, 'This provider has nothing for agents.');
  const { agents } = p;
  const box = body.createDiv({ cls: 'deploy-form' });
  box.createDiv({ cls: 'deploy-fact', text: agents.text });
  ui.codeBlock(box, agents.command, { title: 'Run in a terminal', onCopy: (code) => s.host.copy(code) });
  const row = new Setting(box).setName('Tell agents to leave your apps alone').setDesc(`Writes ${agents.skill.path} in this project`);
  const b = ui.button(row.controlEl, { text: 'Save the skill', onClick: () => {
    try {
      s.deploys.saveSkill(p);
      ui.notice('The skill is saved.');
    } catch (e) {
      ui.notice((e as Error).message, { kind: 'error' });
    }
  } });
  b.el.dataset.deployFocus = 'skill';
}
