// Cloudflare's web API, through the token Helenite keeps (accounts.ts). Read from Cloudflare's OpenAPI description,
// https://github.com/cloudflare/api-schemas, in December 2026.
import { permissionText, type ApiRequest } from '../cloudflare-token';
import { ToolError } from '../run';
import type { Services } from '../services';

export class ApiError extends ToolError {
  constructor(message: string, readonly status: number, readonly codes: number[]) {
    super(message);
  }
  get missing(): boolean {
    return this.status === 404;
  }
  /** The token may not do this, or is no longer good. */
  get refused(): boolean {
    return !/not.enabled/i.test(this.message) && (this.status === 401 || this.status === 403 || this.codes.includes(10000));
  }
}

export type Json = Record<string, any>;

export class CloudflareApi {
  constructor(private services: Services, private account: string) {}

  async send<T = any>(method: ApiRequest['method'], path: string, o: { query?: Record<string, string>; body?: unknown } = {}): Promise<{ result: T; info: Json }> {
    for (let turn = 0; ; turn++) {
      const res = (await this.services.accounts.call(this.account, 'request', { method, path, ...o })) as { status: number; text: string; retryAfter: number };
      // Too many requests in five minutes: nothing was done, so it is safe to ask again.
      if (res.status === 429 && turn < 5) {
        await this.services.sleep(Math.min(Math.max(res.retryAfter, 5), 300) * 1000);
        continue;
      }
      let said: Json | null = null;
      try {
        said = JSON.parse(res.text);
      } catch {}
      if (res.status >= 200 && res.status < 300 && said?.success === true) return { result: said.result as T, info: said.result_info ?? {} };
      const errors: Json[] = Array.isArray(said?.errors) ? said.errors : [];
      const why = errors.map((e) => e.message).filter(Boolean).join(' ') || `it answered ${res.status}`;
      const e = new ApiError(why, res.status, errors.map((x) => Number(x.code)));
      // 401 without the code of a missing permission: the token itself is no longer good.
      if (e.refused) e.message = res.status === 401 && !e.codes.includes(10000) ? `Cloudflare does not accept the token any more: ${why}. Change it under Providers.` : permissionText(method, path);
      throw e;
    }
  }

  get = async <T = any>(path: string, query?: Record<string, string>): Promise<T> => (await this.send<T>('GET', path, { query })).result;
  post = async <T = any>(path: string, body: unknown): Promise<T> => (await this.send<T>('POST', path, { body })).result;
  put = async <T = any>(path: string, body: unknown): Promise<T> => (await this.send<T>('PUT', path, { body })).result;

  /** Null when there is no such thing. */
  async find<T = any>(path: string): Promise<T | null> {
    try {
      return await this.get<T>(path);
    } catch (e) {
      if (e instanceof ApiError && e.missing) return null;
      throw e;
    }
  }

  /** Safe to run again. */
  async remove(path: string): Promise<void> {
    try {
      await this.send('DELETE', path);
    } catch (e) {
      if (!(e instanceof ApiError && e.missing)) throw e;
    }
  }
}
