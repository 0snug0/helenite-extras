// What is sent to Resend, and what its answers mean. The key is not here: `accounts.ts` sends, with the key that Helenite keeps.
// API: https://resend.com/docs/api-reference/emails/send-email

/** The account type of `accounts.ts`: `app.accounts.connect(RESEND_TYPE, el)` draws its form. */
export const RESEND_TYPE = 'private-mail:resend';
export const API = 'https://api.resend.com';

export interface ResendMail {
  from: string;
  to: string[];
  subject: string;
  text: string;
  reply_to?: string;
  headers?: Record<string, string>;
}

export interface ResendRequest {
  /** Resend sends one key once, within 24 hours. */
  once: string;
  mail: ResendMail;
}

export interface ResendAnswer {
  status: number;
  text: string;
}

/** Null: it was sent. `key`: the key is what is wrong. `unsure`: it may have been sent. */
export function readAnswer({ status, text }: ResendAnswer): { message: string; key?: boolean; unsure?: boolean } | null {
  if (status >= 200 && status < 300) return null;
  let said = { name: '', message: '' };
  try {
    const { name, message } = JSON.parse(text) as Record<string, unknown>;
    said = { name: String(name ?? ''), message: String(message ?? '') };
  } catch {
    // Not from Resend itself, such as a proxy's page.
  }
  const unsure = status >= 500 || said.name === 'concurrent_idempotent_requests';
  const key = status === 401 || /_api_key$/.test(said.name);
  return { message: said.message || `it answered ${status}`, ...(key && { key }), ...(unsure && { unsure }) };
}
