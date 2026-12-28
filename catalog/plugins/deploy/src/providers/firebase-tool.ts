// The `firebase` command-line tool: its commands (as JSON), and its MCP server, the only part that writes documents.
// Read from firebase-tools 15.30 and https://firebase.google.com/docs/cli.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { McpClient } from '../mcp';
import { run, start, ToolError } from '../run';
import { Moved } from '../sync';

export const TOOL = 'firebase';
/** Other ways Firebase's tool finds a sign-in. They are taken away, so it is the account shown or none. */
const OTHER_SIGN_INS = ['FIREBASE_TOKEN', 'GOOGLE_APPLICATION_CREDENTIALS', 'GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST'];
const DOCUMENT_TOOLS = ['firebase_get_environment', ...['list_documents', 'get_document', 'update_document', 'delete_document'].map((t) => `firestore_${t}`)];

/** How long to wait between tries while a new project gets ready. */
export const settle = { ms: 10_000 };

export interface Doc {
  name: string;
  fields: Record<string, any>;
  updateTime: string;
}

/** A folder of its own for one run: Firebase's tool reads its settings from, and writes logs to, where it runs. */
export function workFolder(): string {
  return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helenite-deploy-')));
}

/** The error in the tool's JSON answer, else what it printed. */
function toolMessage(e: ToolError & { stdout?: string }): string {
  try {
    const said = JSON.parse((e.stdout ?? '').slice((e.stdout ?? '').indexOf('{')));
    if (typeof said.error === 'string') return said.error;
  } catch {}
  return e.message;
}

export async function signedIn(): Promise<string | null> {
  const cwd = workFolder();
  try {
    // Without --json, which would print the sign-in's secrets.
    const { stdout } = await run(TOOL, ['login:list'], { cwd, without: OTHER_SIGN_INS, timeoutMs: 30_000 });
    return /Logged in as (\S+@\S+)/.exec(stdout)?.[1] ?? null;
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

export class FirebaseTool {
  readonly dir = workFolder();
  private mcp: Promise<McpClient> | null = null;

  constructor(readonly account: string, readonly project: string | null) {
    this.write('firebase.json', '{}');
    if (project) this.write('.firebaserc', JSON.stringify({ projects: { default: project } }));
  }

  write(file: string, text: string): void {
    fs.writeFileSync(path.join(this.dir, file), text);
  }

  /** One command, answered as JSON. */
  async command<T = unknown>(args: string[], timeoutMs = 180_000): Promise<T> {
    const all = [...args, ...(this.project ? ['--project', this.project] : []), '--account', this.account, '--non-interactive', '--json'];
    let out: string;
    try {
      out = (await run(TOOL, all, { cwd: this.dir, without: OTHER_SIGN_INS, timeoutMs })).stdout;
    } catch (e) {
      if (!(e instanceof ToolError) || e.kind !== 'failed') throw e;
      const message = toolMessage(e);
      if (/reauth|credentials are no longer valid|run firebase login/i.test(message)) throw new ToolError(`${message}\nSign in again: ${TOOL} login --reauth`, 'signed-out');
      throw new ToolError(message);
    }
    try {
      return JSON.parse(out.slice(out.indexOf('{'))).result as T;
    } catch {
      throw new ToolError(`"firebase ${args[0]}" gave an answer this plugin cannot read. Its version may be too old: npm install -g firebase-tools`);
    }
  }

  /** A command that a project made a moment ago may refuse: Google needs some minutes to let its owner in everywhere. */
  async settled(args: string[], waiting: () => void, tries = 18): Promise<void> {
    for (let left = tries; ; left--) {
      try {
        return void (await this.command(args));
      } catch (e) {
        if (!left || !/wait a few minutes|may take a few minutes/i.test((e as Error).message)) throw e;
        waiting();
        await new Promise((r) => setTimeout(r, settle.ms));
      }
    }
  }

  private async documents(): Promise<McpClient> {
    return (this.mcp ??= (async () => {
      const child = start(TOOL, ['mcp', '--dir', this.dir, '--tools', DOCUMENT_TOOLS.join(',')], { cwd: this.dir, without: OTHER_SIGN_INS });
      const mcp = await McpClient.open(child, TOOL);
      const env = String(await mcp.call('firebase_get_environment', {}));
      const says = (what: string) => new RegExp(`^${what}: (\\S+)`, 'm').exec(env)?.[1];
      if (says('Authenticated User') !== this.account || says('Active Project ID') !== this.project) {
        mcp.close();
        throw new ToolError(`Firebase's tool is not signed in as ${this.account} for ${this.project}. Run: firebase login:use ${this.account}`, 'signed-out');
      }
      this.billing = says('Billing Enabled') === 'Yes';
      return mcp;
    })());
  }
  private billing = false;

  /** Whether the project can bill, as far as Firebase's tool can tell. */
  async bills(): Promise<boolean> {
    await this.documents();
    return this.billing;
  }

  async getDoc(name: string): Promise<Doc | null> {
    try {
      return await (await this.documents()).call('firestore_get_document', { name });
    } catch (e) {
      if (/NOT_FOUND|not found/i.test((e as Error).message)) return null;
      throw e;
    }
  }

  async listDocs(parent: string, collectionId: string): Promise<Doc[]> {
    const mcp = await this.documents();
    const out: Doc[] = [];
    let pageToken: string | undefined;
    do {
      const page = await mcp.call('firestore_list_documents', { parent, collectionId, pageSize: 100, ...(pageToken ? { pageToken } : {}) });
      // An empty collection answers {}. Anything else is not an answer: taking it for "no notes" could lose some.
      if (!page || typeof page !== 'object') throw new ToolError(`Firebase's tool gave an answer this plugin cannot read: ${String(page).slice(0, 200)}`);
      out.push(...(page.documents ?? []));
      pageToken = page.nextPageToken || undefined;
    } while (pageToken);
    return out;
  }

  /** `version`: the document's `updateTime` it replaces, null when there must be none, absent when either is fine. */
  async putDoc(name: string, fields: Record<string, any>, version?: string | null): Promise<void> {
    const currentDocument = version === undefined ? {} : { currentDocument: version === null ? { exists: false } : { updateTime: version } };
    await this.guarded(async () => (await this.documents()).call('firestore_update_document', { document: { name, fields }, ...currentDocument }));
  }

  async deleteDoc(name: string, version?: string): Promise<void> {
    await this.guarded(async () => (await this.documents()).call('firestore_delete_document', { name, ...(version ? { currentDocument: { updateTime: version } } : {}) }));
  }

  private async guarded(fn: () => Promise<unknown>): Promise<void> {
    try {
      await fn();
    } catch (e) {
      const message = (e as Error).message;
      if (/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED|base version|already exists/i.test(message)) throw new Moved(message);
      throw e;
    }
  }

  close(): void {
    this.mcp?.then((m) => m.close(), () => {});
    fs.rmSync(this.dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

export const str = (stringValue: string) => ({ stringValue });
export const strs = (values: string[]) => ({ arrayValue: { values: values.map(str) } });
