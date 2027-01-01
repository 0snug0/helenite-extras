// The `helenite` module for a test of a screen: the real parts, and notices that are only noted.
import * as parts from '../../../../../packages/ui/src/index';

export const notices: string[] = [];
export const ui = { ...parts, notice: (text: string) => void notices.push(text) };
