// Deploy's own calls to a gateway, with a key it made a moment ago. Through Node: the window would add an `Origin`.
import http from 'node:http';
import https from 'node:https';

export class GatewayRefusal extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}
/** What answered is not the gateway: nothing is there yet, or the host has something to say. */
export class NoGateway extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export interface CallOptions { key: string | null; headers?: Record<string, string>; timeoutMs?: number }

export function callOnce(address: string, op: string, args: unknown, o: CallOptions): Promise<any> {
  const to = new URL(address);
  // Plain http only on this computer, where the tests run the gateway.
  const local = to.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(to.hostname);
  if (to.protocol !== 'https:' && !local) return Promise.reject(new Error('A database is reached only over https.'));
  const body = Buffer.from(JSON.stringify({ v: 1, op, args }));
  return new Promise((resolve, reject) => {
    const headers = { 'content-type': 'application/json', 'content-length': body.length, 'user-agent': 'Helenite-Deploy/0.1', ...(o.key ? { 'x-helenite-key': o.key } : {}), ...o.headers };
    const req = (local ? http : https).request(to, { method: 'POST', headers, timeout: o.timeoutMs ?? 60_000 }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (p: Buffer) => parts.push(p));
      res.on('error', reject);
      res.on('end', () => {
        const text = Buffer.concat(parts).toString('utf8');
        let said: any;
        try {
          said = JSON.parse(text);
        } catch {}
        if (said?.ok === true) return resolve(said.value);
        if (said?.ok === false && typeof said.error?.code === 'string') return reject(new GatewayRefusal(said.error.code, String(said.error.message)));
        reject(new NoGateway(res.statusCode ?? 0, res.statusCode === 540 ? 'The project is paused.' : `It answered ${res.statusCode}.`));
      });
    });
    req.on('timeout', () => req.destroy(new Error('No answer in a minute.')));
    req.on('error', reject);
    req.end(body);
  });
}

export type Gateway = (op: string, args?: unknown) => Promise<any>;

/** Every call of a move is safe to send twice, so an answer that got lost is asked for again. */
export function gateway(address: string, key: string, sleep: (ms: number) => Promise<void>): Gateway {
  return async (op, args = {}) => {
    for (let turn = 0; ; turn++) {
      try {
        return await callOnce(address, op, args, { key });
      } catch (e) {
        const again = e instanceof GatewayRefusal ? e.code === 'busy' : !(e instanceof NoGateway) || e.status === 429 || (e.status >= 500 && e.status !== 540);
        if (!again || turn >= 3) throw e;
        await sleep(1_000 * 3 ** turn);
      }
    }
  };
}
