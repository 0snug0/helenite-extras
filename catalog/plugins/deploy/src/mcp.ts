// Speaks to a command-line tool's own MCP server over its input and output, one JSON message a line. Firebase's tool
// writes documents only this way.
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { ToolError } from './run';

interface Reply {
  id?: number;
  result?: any;
  error?: { message?: string };
}

export class McpClient {
  private next = 1;
  private waiting = new Map<number, { resolve: (r: any) => void; reject: (e: Error) => void }>();
  private rest = '';
  private errors = '';
  private ended: Error | null = null;

  private constructor(private child: ChildProcessWithoutNullStreams, private tool: string, private timeoutMs: number) {
    child.stdout.setEncoding('utf8').on('data', (d: string) => this.read(d));
    child.stderr.setEncoding('utf8').on('data', (d: string) => (this.errors = (this.errors + d).slice(-4000)));
    child.stdin.on('error', () => {});
    child.on('error', (e: NodeJS.ErrnoException) => this.end(e.code === 'ENOENT' ? new ToolError(`"${tool}" is not installed.`, 'missing') : new ToolError(e.message)));
    child.on('close', () => this.end(new ToolError(this.errors.trim() || `"${tool}" stopped before it was done.`)));
  }

  static async open(child: ChildProcessWithoutNullStreams, tool: string, timeoutMs = 60_000): Promise<McpClient> {
    const c = new McpClient(child, tool, timeoutMs);
    try {
      await c.ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'helenite-deploy', version: '1' } });
      c.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      return c;
    } catch (e) {
      c.close();
      throw e;
    }
  }

  /** Calls a tool. Its answer is the structured result, else its text (parsed when it is JSON). */
  async call(name: string, args: Record<string, unknown>): Promise<any> {
    const r = await this.ask('tools/call', { name, arguments: args });
    const text = (Array.isArray(r?.content) ? r.content : []).map((c: { text?: string }) => c?.text ?? '').join('\n').trim();
    if (r?.isError) throw new ToolError(text || `"${this.tool}" could not do ${name}.`);
    if (r?.structuredContent) return r.structuredContent;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  close(): void {
    this.child.stdin.end();
    this.child.kill();
  }

  private ask(method: string, params: unknown): Promise<any> {
    if (this.ended) return Promise.reject(this.ended);
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new ToolError(`"${this.tool}" did not answer in time.`));
      }, this.timeoutMs);
      const done = <T>(fn: (v: T) => void) => (v: T) => (clearTimeout(timer), fn(v));
      this.waiting.set(id, { resolve: done(resolve), reject: done(reject) });
      this.send({ jsonrpc: '2.0', id, method, params });
    });
  }

  private send(message: unknown): void {
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  private read(data: string): void {
    const lines = (this.rest + data).split('\n');
    this.rest = lines.pop()!;
    for (const line of lines) {
      let m: Reply;
      try {
        m = JSON.parse(line);
      } catch {
        continue; // A line the tool printed for people.
      }
      const w = m.id === undefined ? undefined : this.waiting.get(m.id);
      if (!w) continue;
      this.waiting.delete(m.id!);
      if (m.error) w.reject(new ToolError(m.error.message ?? 'The tool answered with an error.'));
      else w.resolve(m.result);
    }
  }

  private end(e: Error): void {
    this.ended ??= e;
    for (const w of this.waiting.values()) w.reject(this.ended);
    this.waiting.clear();
  }
}
