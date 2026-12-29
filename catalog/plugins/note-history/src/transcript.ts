// The calls in the end of a Claude Code transcript that could have written a file. Pure.
import type { Call } from './match';

const time = (v: unknown) => (typeof v === 'string' ? Date.parse(v) : NaN);
const text = (v: unknown) => (typeof v === 'string' ? v : undefined);

interface Found {
  name: string;
  input: Record<string, unknown>;
  cwd?: string;
  asked?: number;
  started?: number;
  to?: number;
  failed?: boolean;
}

/**
 * `call-started` is written when a call that can change something begins: a command that only reads, and one that was
 * denied or still waits for you, has none. So a shell command counts only with it. An edit tool counts without it too,
 * once it has worked.
 */
export function callsIn(end: string, session: string): Call[] {
  const found = new Map<string, Found>();
  let cwd: string | undefined;
  for (const line of end.split('\n')) {
    if (!/"(?:call-started|tool_use|tool_result)"/.test(line)) continue;
    let row: any;
    try {
      row = JSON.parse(line);
    } catch {
      continue; // The first line is cut, and the last may still be being written.
    }
    const at = time(row?.timestamp);
    if (Number.isNaN(at)) continue;
    cwd = text(row.cwd) ?? cwd;
    if (row.type === 'call-started' && text(row.toolUseId)) {
      const known = found.get(row.toolUseId);
      found.set(row.toolUseId, { cwd, ...known, name: row.name, input: row.input ?? {}, started: at });
    }
    if (!Array.isArray(row.message?.content)) continue;
    for (const block of row.message.content) {
      if (block?.type === 'tool_use') found.set(block.id, { ...found.get(block.id), name: block.name, input: block.input ?? {}, cwd, asked: at });
      const call = block?.type === 'tool_result' ? found.get(block.tool_use_id) : undefined;
      if (call) Object.assign(call, { to: at, failed: block.is_error === true });
    }
  }
  const calls: Call[] = [];
  for (const { name, input, cwd: folder, asked, started, to, failed } of found.values()) {
    const file = name === 'Edit' || name === 'Write' ? text(input.file_path) : undefined;
    const command = name === 'Bash' ? text(input.command) : undefined;
    if (file && !failed && (started !== undefined || to !== undefined)) calls.push({ session, file, from: started ?? asked!, to });
    // A command that failed may have written before it did.
    else if (command && started !== undefined) calls.push({ session, command, cwd: folder, from: started, to });
  }
  return calls;
}
