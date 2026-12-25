import { describe, expect, it } from 'vitest';
import { takeCommand } from '../src/command';

type Command = { id: string; name: string };

function registry(...start: Command[]) {
  const all = new Map(start.map((command) => [command.id, command]));
  return {
    findCommand: (id: string) => all.get(id),
    addCommand: (command: Command) => all.set(command.id, command),
    removeCommand: (id: string) => void all.delete(id),
  };
}

const ours = { id: 'editor:open-search', name: 'Floating find' };

describe('takeCommand', () => {
  it('puts back the command that was there', () => {
    const builtIn = { id: ours.id, name: 'Built-in find' };
    const commands = registry(builtIn);
    const restore = takeCommand(commands, ours);
    expect(commands.findCommand(ours.id)).toBe(ours);
    restore();
    expect(commands.findCommand(ours.id)).toBe(builtIn);
  });

  it('removes its command when there was none', () => {
    const commands = registry();
    takeCommand(commands, ours)();
    expect(commands.findCommand(ours.id)).toBeUndefined();
  });
});
