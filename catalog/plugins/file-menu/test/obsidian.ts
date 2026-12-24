// The parts of `obsidian` and `helenite` the plugin uses, made up.
export const notices: string[] = [];
/** `helenite`'s notice. */
export const ui = { notice: (text: string) => void notices.push(text) };
export class TAbstractFile {
  constructor(public path: string) {}
  get name() {
    return this.path.split('/').pop()!;
  }
}
export class TFile extends TAbstractFile {
  get extension() {
    const at = this.name.lastIndexOf('.');
    return at > 0 ? this.name.slice(at + 1) : '';
  }
}
export class TFolder extends TAbstractFile {}
export class TextFileView {
  file: TFile | null = null;
  async save() {}
}
export class Plugin {
  commands: any[] = [];
  constructor(public app: any) {}
  addCommand(c: any) {
    this.commands.push(c);
  }
  registerEvent() {}
}
