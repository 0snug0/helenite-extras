// Who can sign in, for all projects: one list of people and one Google client. What each app should have of it, whether it
// has it, and giving it to one app after the other.
import { CLIENT_ID, type Keychain } from './keychain';
import type { Online, Session, SignInGiven, Who } from './providers/types';
import type { SignInPaths } from './providers/worker-config';
import type { State } from './state';

export interface Central {
  /** Lower-case emails. */
  people: string[];
  /** `saved`: when the client or its secret was last changed. */
  google: { id: string; saved: number } | null;
}

export interface SignInStore {
  /** As it is now: another window can have changed it. */
  read(): Promise<unknown>;
  write(c: Central): Promise<void>;
  secret: Keychain;
}

/** Something of Sign-in is not there yet. `what` says what to ask for. */
export class Lacks extends Error {
  constructor(message: string, readonly what: 'people' | 'google' | 'secret') {
    super(message);
  }
}

interface Deps {
  store: SignInStore;
  state: State;
  /** What the app's own files say of its sign-in. Null: it does not take part. */
  paths(o: Online): SignInPaths | null;
  work<T>(o: Online, first: string, fn: (step: (text: string) => void) => Promise<T>): Promise<T>;
  session<T>(o: Online, fn: (s: Session) => Promise<T>): Promise<T>;
  door(o: Online): Promise<void>;
  busy(o: Online): boolean;
  /** Resolves once what is being done now is done. */
  idle(): Promise<unknown>;
  changed(): void;
}

/** What Cloudflare takes for one secret. */
const MOST = 5 * 1024;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const all = (...people: string[]) => [...new Set(people.map((p) => p.toLowerCase()))];

function central(raw: unknown): Central {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { people?: unknown; google?: any };
  const { google } = r;
  return {
    people: Array.isArray(r.people) ? all(...r.people.filter((p) => typeof p === 'string' && p)) : [],
    google: typeof google?.id === 'string' && CLIENT_ID.test(google.id) ? { id: google.id, saved: Number(google.saved) || 0 } : null,
  };
}

function checkSize(people: string[]): void {
  if (Buffer.byteLength(people.join(',')) > MOST) throw new Error('That is more people than one app can hold. Nothing was changed.');
}

export class SignIn {
  /** As it was last read. */
  now: Central = { people: [], google: null };
  /** Why an app could not be changed, by its id. */
  readonly failed = new Map<string, string>();

  constructor(private deps: Deps) {}

  async read(): Promise<Central> {
    return (this.now = central(await this.deps.store.read()));
  }

  private async save(change: (c: Central) => Central): Promise<void> {
    const next = change(await this.read());
    checkSize(next.people);
    await this.deps.store.write(next);
    this.now = next;
    this.deps.changed();
  }

  get lasting(): boolean {
    return this.deps.store.secret.lasting;
  }
  async hasSecret(): Promise<boolean> {
    return !!this.now.google && !!(await this.deps.store.secret.get(this.now.google.id));
  }

  add(people: string[]): Promise<void> {
    return this.save((c) => {
      if (!people.length) throw new Error('Type an email address.');
      if (people.every((p) => c.people.includes(p))) throw new Error(`${people.join(', ')} ${people.length === 1 ? 'is' : 'are'} on the list already.`);
      return { ...c, people: all(...c.people, ...people) };
    });
  }

  drop(person: string): Promise<void> {
    return this.save((c) => {
      const people = c.people.filter((p) => p !== person);
      if (!people.length) throw new Error('Someone has to stay on the list. Add another person first.');
      return { ...c, people };
    });
  }

  /** An empty secret keeps the one there is, for the same client. */
  async setClient(id: string, secret: string): Promise<void> {
    if (!CLIENT_ID.test(id)) throw new Error('A client ID ends in .apps.googleusercontent.com.');
    const { google } = await this.read();
    if (!secret) {
      if (google?.id === id && (await this.hasSecret())) return;
      throw new Error('Type the client secret too.');
    }
    await this.deps.store.secret.set(id, secret);
    await this.save((c) => ({ ...c, google: { id, saved: Math.max(Date.now(), (c.google?.saved ?? 0) + 1) } }));
  }

  /** It is given the people, or will be with its next update. */
  takesPart(o: Online): boolean {
    return !!o.signedIn || !!this.deps.paths(o);
  }

  /** An own Worker nothing was set for uses the list. An app that was online before there was one keeps its people. */
  who(o: Online): Who {
    return o.who ?? (o.source.kind === 'worker' ? 'list' : 'own');
  }

  /** Who can open an app that shows notes, or a server: the account it was put online with always can. */
  peopleOf(o: Online, who = this.who(o), people = o.people ?? []): string[] {
    return who === 'list' && this.now.people.length ? all(o.account, ...this.now.people) : people;
  }

  /** What an app with its own Worker gets. `whole`: the client too, also when it has it. Throws `Lacks`, or when it is too much. */
  async given(o: Pick<Online, 'who' | 'people' | 'signedIn'>, paths: SignInPaths, whole: boolean): Promise<SignInGiven> {
    const { people: list, google } = await this.read();
    const who = o.who ?? 'list';
    const people = who === 'none' ? [] : who === 'own' ? (o.people ?? []) : list;
    if (!people.length && who === 'list') throw new Lacks('No one is on the list in Sign-in yet. Add someone there first.', 'people');
    if (!people.length && who === 'own') throw new Error('Name at least one person.');
    checkSize(people);
    const had = o.signedIn;
    const wants = whole || !had?.client || (!!google && this.newer(google, had));
    let client: SignInGiven['client'] = null;
    if (wants) {
      const secret = google && (await this.deps.store.secret.get(google.id));
      // With no one on its list the app is closed, with or without a client.
      if (!google && who !== 'none') throw new Lacks('Sign-in has no Google client yet. Set it there first.', 'google');
      if (google && !secret && who !== 'none') throw new Lacks('The secret of the Google client is not on this computer. Set it in Sign-in first.', 'secret');
      if (google && secret) client = { ...google, secret };
    }
    return { client, people, callback: paths.callback, private: paths.private };
  }
  /** A second Mac can have the same client, saved there at another time. */
  private newer = (g: NonNullable<Central['google']>, had: NonNullable<Online['signedIn']>) => g.id !== had.client || g.saved > had.saved;

  /** What has to be set in Sign-in before this can go online or be updated. */
  async lacks(o: Online): Promise<Lacks | null> {
    const paths = o.source.kind === 'worker' ? this.deps.paths(o) : null;
    if (!paths) return null;
    return this.given(o, paths, true).then(() => null, (e) => (e instanceof Lacks ? e : null));
  }

  /** The list or the client changed, and the app does not have that yet. A list with no one on it was never set up here. */
  behind(o: Online): boolean {
    if (o.made.removing || (o.at === undefined && !o.access && !o.signedIn)) return false;
    const { people, google } = this.now;
    const who = this.who(o);
    if (o.source.kind !== 'worker') return who === 'list' && people.length > 0 && this.isSet(o) && !same(this.peopleOf(o), o.people ?? []);
    const s = o.signedIn;
    if (!s || who === 'none') return !!s && s.people.length > 0;
    return (who === 'own' ? !same(o.people ?? [], s.people) : people.length > 0 && !same(people, s.people)) || (!!google && this.newer(google, s));
  }
  /** Who can open it is set online. */
  private isSet = (o: Online) => !!o.access || o.source.kind === 'server';

  /** Whether giving the apps what they lack needs a secret that is not here. */
  async needsSecret(): Promise<boolean> {
    await this.read();
    const { google } = this.now;
    return !!google && this.deps.state.all().some((o) => o.signedIn && this.who(o) !== 'none' && this.behind(o) && this.newer(google, o.signedIn)) && !(await this.hasSecret());
  }

  /** Gives every app that is behind what changed, one after the other. One that fails does not stop the rest. */
  async apply(): Promise<void> {
    await this.read();
    for (const o of this.deps.state.all().filter((x) => this.behind(x))) {
      try {
        while (this.deps.busy(o)) await this.deps.idle();
        if (this.deps.state.get(o.id) !== o || !this.behind(o)) continue;
        await this.give(o, this.who(o), o.people);
      } catch (e) {
        this.failed.set(o.id, (e as Error).message);
      }
      this.deps.changed();
    }
  }

  /** Who can open one app. Counts at once, or with its next update when it does not take part yet. */
  async choose(o: Online, who: Who, people: string[]): Promise<void> {
    if (who === 'none' && o.source.kind !== 'worker') throw new Error('Choose who can open it.');
    if (o.source.kind !== 'worker' && !o.people) throw new Error('Choose who can open it.');
    if (who === 'own' && !people.length) throw new Error('Name at least one person.');
    if (o.source.kind !== 'worker' || o.signedIn) return this.give(o, who, who === 'own' ? people : o.people);
    if (!this.deps.paths(o)) throw new Error(`${o.source.name}’s own code decides who can open it.`);
    checkSize(people);
    Object.assign(o, { who, people: who === 'own' ? people : null });
    await this.deps.state.save();
    this.deps.changed();
  }

  private give(o: Online, who: Who, people: string[] | null): Promise<void> {
    const worker = o.source.kind === 'worker';
    return this.deps.work(o, 'Changing who can open it…', async () => {
      await this.read();
      const given = worker ? await this.given({ who, people, signedIn: o.signedIn }, o.signedIn!, false) : null;
      const now = given ? given.people : this.peopleOf(o, who, people ?? []);
      // Before it was ever set up, there is nothing online to change yet.
      if (worker || this.isSet(o)) await this.deps.session(o, (s) => s.setPeople({ people: now, access: o.access ?? { read: '', write: '' }, ...(given ? { signIn: given } : {}) }));
      Object.assign(o, { who, people: worker && who !== 'own' ? null : now });
      this.failed.delete(o.id);
      await this.deps.state.save();
    });
  }

  /** Opens the app as a stranger again. */
  checkDoor(o: Online): Promise<void> {
    return this.deps.work(o, 'Checking that strangers are refused…', async () => {
      await this.deps.door(o);
      await this.deps.state.save();
    });
  }
}
