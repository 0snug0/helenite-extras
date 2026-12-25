// The plugin takes over a command id Helenite already has, and hands it back when it is turned off.

export interface CommandRegistry<C extends { id: string }> {
  findCommand(id: string): C | undefined;
  addCommand(command: C): unknown;
  removeCommand(id: string): void;
}

/** Adds `command` and returns what undoes it: the command that had the id comes back, or ours is removed. */
export function takeCommand<C extends { id: string }>(commands: CommandRegistry<C>, command: C): () => void {
  const previous = commands.findCommand(command.id);
  commands.addCommand(command);
  return () => {
    if (previous) commands.addCommand(previous);
    else commands.removeCommand(command.id);
  };
}
