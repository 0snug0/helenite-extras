// Filter rules: what the agent may propose, how its answer is checked, and how a rule reads. Pure.
// The line the user approves is written here from the rule itself. Nothing the agent says about a rule is ever shown.
import type { MailAddress, MailRule } from 'helenite';
import { bundleIcon, type BundleRule } from '../../bundles';
import type { Message } from '../../store/types';
import { mailboxOf } from '../words';

/** A rule at helenite.app, or one that sorts the inbox on this Mac. */
export type AnyRule = { at: 'relay'; rule: MailRule } | { at: 'inbox'; rule: BundleRule };

const MOST = 10;
const ACTIONS = ['forward', 'spam', 'drop', 'keep', 'bundle'] as const;

export function schemaFor(addresses: readonly MailAddress[]): object {
  const text = { type: 'string', maxLength: 200 };
  return {
    type: 'object',
    additionalProperties: false,
    required: ['rules'],
    properties: {
      rules: {
        type: 'array',
        maxItems: MOST,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['action'],
          properties: {
            action: { type: 'string', enum: [...ACTIONS] },
            bundle: { type: 'string', maxLength: 40 },
            to: { type: 'string', enum: addresses.map((a) => a.address) },
            from: text,
            subject: text,
            list: { type: 'boolean' },
          },
        },
      },
    },
  };
}

/** `request` is what the user typed on the settings screen. */
export const instructionsFor = (request: string, addresses: readonly MailAddress[]): string => `You turn a request into mail filter rules for the user's private mailbox. The user reviews each rule before it applies.

The request, as a JSON string: ${JSON.stringify(request)}

A rule has an action and at least one condition; a message must meet all conditions of a rule. The first rule that fits decides, so put an exception before the rule it is an exception to. Use as few rules as will do, ${MOST} at most.

Actions:
- forward: send it on to the user's Gmail; it does not stay in this inbox.
- spam: keep it in the Spam list.
- drop: delete it unseen. It cannot be undone, so use it only when the request says to drop, delete or block.
- keep: leave it in the inbox, as an exception to another rule.
- bundle: show it in the inbox folded into a group; name the group in "bundle".

Conditions:
- to: the user's address it was sent to, one of ${addresses.map((a) => a.address).join(', ')}.
- from: the sender's whole address, where * stands for any text, such as *@shop.example.
- subject: a word or phrase in the subject.
- list: true for newsletters and mailing lists.

When the request cannot be done with these rules, answer with an empty list. A list of recent senders follows, only to look up the address of a sender the request names.`;

/** Who wrote lately, one line each: how the agent finds the address of "the bike shop". */
export function sendersIn(messages: readonly Message[], most = 60): string {
  const lines = new Set<string>();
  for (const m of messages) {
    const p = m.from[0];
    if (p?.address) lines.add(`${p.name} <${p.address}>${m.list ? ' (mailing list)' : ''}`.replace(/\s+/g, ' ').trim().slice(0, 200));
    if (lines.size === most) break;
  }
  return [...lines].join('\n');
}

const line = (v: unknown, most: number): string => (typeof v === 'string' ? v.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, most) : '');

/** helenite.app compares a whole address, so a bare name or domain gets its stars. */
function wholeAddress(from: string): string {
  const f = from.toLowerCase();
  if (f.includes('@') || f.includes('*')) return f;
  return f.includes('.') && !f.includes(' ') ? `*@${f}` : `*${f}*`;
}

/** The agent's answer as rules. What is not one is left out. */
export function readRules(value: unknown, addresses: readonly MailAddress[]): AnyRule[] {
  const list = (value as { rules?: unknown } | null)?.rules;
  if (!Array.isArray(list)) return [];
  const found: AnyRule[] = [];
  for (const raw of list.slice(0, MOST)) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const action = ACTIONS.find((a) => a === r.action);
    const to = r.to === undefined || r.to === null || r.to === '' ? undefined : addresses.find((a) => a.address === r.to);
    // An address that is not the user's would leave a rule that is wider than it was meant.
    if (!action || (r.to && !to)) continue;
    const from = line(r.from, 200);
    const subject = line(r.subject, 200);
    const isList = r.list === true;
    // The same for a condition that cannot be read.
    if ((r.from && !from) || (r.subject && !subject)) continue;
    if (!to && !from && !subject && !isList) continue;
    if (action === 'bundle') {
      const bundle = line(r.bundle, 40);
      if (bundle) found.push({ at: 'inbox', rule: { bundle, from: from || null, subject: subject || null, sentTo: to?.address ?? null, list: isList || null } });
      continue;
    }
    found.push({ at: 'relay', rule: { ...(to && { to: to.alias }), ...(from && { from: wholeAddress(from) }), ...(subject && { subject }), ...(isList && { list: true as const }), then: action } });
  }
  return found.filter((r, i) => found.findIndex((other) => sameRule(other, r)) === i);
}

const keyOf = ({ at, rule }: AnyRule): string =>
  at === 'relay'
    ? JSON.stringify([at, rule.to === undefined ? 0 : rule.to, rule.from ?? null, rule.subject ?? null, !!rule.list, rule.then])
    : JSON.stringify([at, rule.sentTo, rule.from, rule.subject, rule.list, rule.bundle]);

export const sameRule = (a: AnyRule, b: AnyRule): boolean => keyOf(a) === keyOf(b);

/** A new rule goes first, but after those proposed before it in the same answer: the first that fits decides. */
export function insertRule<T extends AnyRule>(list: readonly T[], rule: T, earlier: readonly AnyRule[]): T[] {
  const at = list.findLastIndex((r) => earlier.some((e) => sameRule(e, r))) + 1;
  return [...list.slice(0, at), rule, ...list.slice(at)];
}

const THEN: Record<MailRule['then'], { text: string; icon: string }> = {
  forward: { text: 'forward to Gmail', icon: 'forward' },
  spam: { text: 'spam', icon: 'shield-alert' },
  drop: { text: 'delete', icon: 'trash-2' },
  keep: { text: 'keep in the inbox', icon: 'inbox' },
};

/** "Mail to shop: forward to Gmail". `own` is the local part of the address without an alias. */
export function readsAs(any: AnyRule, own: string): { text: string; icon: string } {
  const { rule } = any;
  const to = any.at === 'relay' ? (any.rule.to === null ? own : any.rule.to) : any.rule.sentTo && mailboxOf(any.rule.sentTo);
  const when = [
    to && `mail to ${to}`,
    rule.from && `from ${rule.from}`,
    rule.subject && `subject has “${rule.subject}”`,
    rule.list === true && 'from a mailing list',
    rule.list === false && 'not from a mailing list',
  ].filter(Boolean).join(', ');
  const then = any.at === 'relay' ? THEN[any.rule.then] : { text: `bundle as “${any.rule.bundle}”`, icon: bundleIcon(any.rule.bundle) };
  return { text: `${when.charAt(0).toUpperCase()}${when.slice(1)}: ${then.text}`, icon: then.icon };
}
