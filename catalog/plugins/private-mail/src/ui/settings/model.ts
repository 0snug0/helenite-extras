// What the settings screen shows and does, without the drawing: the addresses, filters and forwarding at helenite.app, and the
// filters that wait for approval. One per plugin, so a proposal is still there when the user comes back to the screen.
import type { MailInfo } from 'helenite';
import { bundleRules, saveBundleRules } from '../../bundles';
import type PrivateMailPlugin from '../../main';
import type { Relay } from '../../store/types';
import { insertRule, instructionsFor, readRules, sameRule, schemaFor, sendersIn, type AnyRule } from './rules';

/** Where a problem is shown. */
export type Place = 'addresses' | 'new-address' | 'filters' | 'ask' | 'forward';
export interface Problem {
  code: string;
  message: string;
}

export interface Proposal {
  id: number;
  rule: AnyRule;
  /** What was proposed before it in the same answer, and so is tried before it. */
  earlier: AnyRule[];
  busy: boolean;
}

/** Problems with the whole account: they show at the top. */
const STATES = ['signed-out', 'offline', 'blocked'];

export const problemOf = (e: unknown): Problem => ({
  code: String((e as { code?: unknown } | null)?.code ?? 'error'),
  message: e instanceof Error ? e.message : String(e),
});

type Undo = () => Promise<boolean>;

export class SettingsModel {
  /** Null: not known yet, or `problem` says why not. */
  info: MailInfo | null = null;
  problem: Problem | null = null;
  errors: Partial<Record<Place, string>> = {};
  proposals: Proposal[] = [];
  asking = false;
  /** Goes up with each change that was asked for, so that a switch that was refused is drawn back. */
  version = 0;
  private ids = 0;
  private last: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();

  constructor(private plugin: PrivateMailPlugin) {}

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  changed(): void {
    for (const cb of [...this.listeners]) cb();
  }

  load(): Promise<boolean> {
    return this.call(null, (relay) => relay.info());
  }

  /** One call at a time: each answers with everything, so an older answer must not come last. Never rejects. */
  private call(place: Place | null, work: (relay: Relay) => Promise<MailInfo>): Promise<boolean> {
    const mine = this.last.then(async () => {
      if (place) delete this.errors[place];
      try {
        this.info = await work(this.plugin.mailbox.relay);
        this.problem = null;
        return true;
      } catch (e) {
        const problem = problemOf(e);
        if (!place || STATES.includes(problem.code)) this.problem = problem;
        if (problem.code === 'signed-out') this.info = null;
        if (place) this.errors[place] = problem.code === 'unverified' ? 'A filter forwards mail, so turn on Gmail forwarding first.' : problem.message;
        return false;
      } finally {
        if (place) this.version++;
        this.changed();
      }
    });
    this.last = mine;
    return mine;
  }

  /** Turning one on makes this the project that keeps the mail. */
  async setAddress(alias: string | null, on: boolean, place: Place = 'addresses'): Promise<boolean> {
    if (!(await this.call(place, (relay) => relay.setAddress(alias, on)))) return false;
    void (on ? this.plugin.keepMailHere() : this.plugin.fetcher.run());
    // Which project keeps the mail may have changed with it.
    this.changed();
    return true;
  }

  /** `typed` is an alias, or the whole address with it. */
  async addAlias(typed: string): Promise<boolean> {
    const own = this.info?.addresses.find((a) => a.alias === null)?.address ?? '';
    const name = typed.trim().toLowerCase();
    const alias = own && name.endsWith(`.${own}`) ? name.slice(0, -own.length - 1) : name;
    const say = (message: string) => ((this.errors['new-address'] = message), this.changed(), false);
    if (!alias) return say('Type a name.');
    if (this.info?.addresses.some((a) => a.alias === alias)) return say('You have this address already.');
    return this.setAddress(alias, true, 'new-address');
  }

  /** Answers how to undo it, or null when it was refused. */
  async removeAlias(alias: string): Promise<Undo | null> {
    const on = !!this.info?.addresses.find((a) => a.alias === alias)?.on;
    return (await this.call('addresses', (relay) => relay.removeAddress(alias))) ? () => this.setAddress(alias, on) : null;
  }

  forward(on: boolean): Promise<boolean> {
    return this.call('forward', async (relay) => {
      if (!on) return relay.setForward(null);
      const to = this.info?.send?.to ?? this.info?.forward?.address;
      if (!to) throw new Error('There is no Google address to forward to.');
      return relay.setForward(to);
    });
  }

  /** In the order they are tried, those at helenite.app first. */
  rules(): AnyRule[] {
    const { store } = this.plugin.mailbox;
    return [...this.relayRules(this.info), ...(store ? bundleRules(store) : []).map((rule): AnyRule => ({ at: 'inbox', rule }))];
  }

  private relayRules(info: MailInfo | null): (AnyRule & { at: 'relay' })[] {
    return (info?.rules ?? []).map((rule) => ({ at: 'relay', rule }));
  }

  /** Changes the list a rule is in. That at helenite.app is asked for first, as another window can have changed it. */
  private async change(at: AnyRule['at'], edit: (list: AnyRule[]) => AnyRule[]): Promise<boolean> {
    if (at === 'relay') {
      return this.call('filters', async (relay) => {
        const next = edit(this.relayRules(await relay.info()));
        return relay.setRules(next.flatMap((r) => (r.at === 'relay' ? [r.rule] : [])));
      });
    }
    delete this.errors.filters;
    try {
      const { store } = this.plugin.mailbox;
      if (!store) throw new Error('This project keeps no mail, so there is nothing to bundle. Press “Keep mail here” first.');
      const now = bundleRules(store).map((rule): AnyRule => ({ at: 'inbox', rule }));
      saveBundleRules(store, edit(now).flatMap((r) => (r.at === 'inbox' ? [r.rule] : [])));
      return true;
    } catch (e) {
      this.errors.filters = problemOf(e).message;
      return false;
    } finally {
      this.changed();
    }
  }

  async removeRule(rule: AnyRule): Promise<Undo | null> {
    let at = -1;
    const done = await this.change(rule.at, (list) => {
      at = list.findIndex((r) => sameRule(r, rule));
      return list.filter((_, i) => i !== at);
    });
    return done ? () => this.change(rule.at, (list) => (at < 0 ? list : [...list.slice(0, at), rule, ...list.slice(at)])) : null;
  }

  /** Asks the agent for filters. They only wait here: none applies before `approve`. True: there is something to approve. */
  async ask(request: string): Promise<boolean> {
    const addresses = this.info?.addresses;
    if (this.asking || !addresses) return false;
    this.asking = true;
    delete this.errors.ask;
    this.changed();
    const answer = await this.plugin.runAi({
      instructions: instructionsFor(request, addresses),
      untrusted: sendersIn(this.plugin.mailbox.store?.list() ?? []),
      schema: schemaFor(addresses),
      model: 'sonnet',
    });
    this.asking = false;
    let found: AnyRule[] = [];
    if (!answer.ok) this.errors.ask = answer.message;
    else {
      const all = readRules(answer.value, addresses);
      const known = [...this.rules(), ...this.proposals.map((p) => p.rule)];
      found = all.filter((r) => !known.some((k) => sameRule(k, r)));
      if (!all.length) this.errors.ask = 'The agent found no filter that does this. Say it in another way.';
      else if (!found.length) this.errors.ask = 'You have these filters already.';
      this.proposals = [...found.map((rule) => ({ id: ++this.ids, rule, earlier: all.slice(0, all.indexOf(rule)), busy: false })), ...this.proposals];
    }
    this.changed();
    return found.length > 0;
  }

  async approve(id: number): Promise<boolean> {
    const proposal = this.proposals.find((p) => p.id === id);
    if (!proposal || proposal.busy) return false;
    proposal.busy = true;
    this.changed();
    const { rule, earlier } = proposal;
    const done = await this.change(rule.at, (list) => (list.some((r) => sameRule(r, rule)) ? list : insertRule(list, rule, earlier)));
    proposal.busy = false;
    if (done) this.proposals = this.proposals.filter((p) => p !== proposal);
    this.changed();
    return done;
  }

  discard(id: number): void {
    this.proposals = this.proposals.filter((p) => p.id !== id || p.busy);
    delete this.errors.filters;
    this.changed();
  }

  /** The plugin's own settings: who may send commands, sending, and AI. */
  async save(change: Partial<PrivateMailPlugin['mailSettings']> = {}): Promise<void> {
    Object.assign(this.plugin.mailSettings, change);
    this.changed();
    await this.plugin.saveMailSettings();
  }
}
