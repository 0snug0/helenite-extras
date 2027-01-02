// What the plugin saves in its data.json. Addresses, filters and forwarding are not here: helenite.app holds those.

export interface SendSettings {
  /** How mail to other people goes out. `none`: not set up. */
  via: 'none' | 'resend' | 'gmail';
  /** The From address on the user's own domain. */
  resendFrom: string;
  /** The id of the Google account drafts are made in. Empty: the only one there is. */
  account: string;
}

export interface MailSettings {
  /** The agent reads mail. Off: no mail text reaches a model, and no command runs. */
  aiOn: boolean;
  /** Who may send commands: whole addresses, in lower case. */
  senders: string[];
  send: SendSettings;
  /** Used only in look-ups, such as restaurants near you. */
  town: string;
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Saved data as settings: what is missing or wrong gets its default. */
export function toSettings(saved: unknown): MailSettings {
  const s = (saved ?? {}) as Partial<Record<keyof MailSettings, unknown>>;
  const send = (s.send ?? {}) as Partial<Record<keyof SendSettings, unknown>>;
  const senders = Array.isArray(s.senders) ? s.senders.map((x) => text(x).toLowerCase()).filter(Boolean) : [];
  return {
    aiOn: typeof s.aiOn === 'boolean' ? s.aiOn : true,
    senders: [...new Set(senders)],
    send: { via: send.via === 'resend' || send.via === 'gmail' ? send.via : 'none', resendFrom: text(send.resendFrom), account: text(send.account) },
    town: text(s.town),
  };
}
