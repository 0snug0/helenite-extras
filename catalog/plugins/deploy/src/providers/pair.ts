// Providers made of parts: an app's data in one place and its pages in another, or a page host alone, for a site.
import type { DataProvider, PageHost, Tooled } from './parts';
import type { Plan, Provider, Session, ToolState } from './types';

/** What a page may load and speak to: its own files, and the addresses of its data. */
export function appHeaders(connect: string[], code: boolean): Record<string, string> {
  return {
    'Content-Security-Policy': [
      "default-src 'self'", `script-src 'self'${code ? ' blob:' : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
      `connect-src 'self' ${connect.join(' ')}`, "form-action 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
    ].join('; '),
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
  };
}

/** The first tool that is not ready, and which one it is. */
async function first(tools: Tooled[]): Promise<ToolState[]> {
  const all = await Promise.all(tools.map((t) => t.state()));
  return all.map((s, i): ToolState => {
    const { name, install, signIn } = tools[i]!;
    if (s.state === 'missing') return { what: `${name} tool not installed`, command: install, ...s };
    if (s.state === 'signed-out') return { what: `Signed out of ${name}`, command: signIn, ...s };
    return s.state === 'failed' ? { ...s, message: `${name}: ${s.message}` } : s;
  });
}

/** The two plans as one: the pages' warnings first, then what each makes. */
const join = (data: Plan, pages: Plan): Plan => ({
  creates: [...data.creates, ...pages.creates],
  costs: [...pages.costs, ...data.costs],
  facts: [...data.facts, ...pages.facts],
  after: [...(data.after ?? []), ...(pages.after ?? [])],
  first: [...(data.first ?? []), ...(pages.first ?? [])],
  ...(data.project ? { project: data.project } : {}),
});

export const pair = (data: DataProvider, host: PageHost): Provider => ({
  id: `${data.id}-${host.id}`,
  name: `${data.name}, pages on ${host.name}`,
  kinds: ['app'],
  install: data.install,
  signIn: data.signIn,
  script: data.script,
  form: { ...data.form, files: host.files, fields: [...data.form.fields, ...host.fields] },
  async state() {
    const [one, two] = await first([data, host]);
    if (one!.state !== 'ready') return one!;
    if (two!.state !== 'ready') return two!;
    // A host that signs in where you pick it says what it has instead of an account.
    return { ...one!, says: two!.account || !two!.says ? 'both signed in' : `signed in · ${two!.says}` };
  },
  projects: data.projects,
  newProject: data.newProject,
  newId: host.newId,
  address: async ({ id }) => host.address(id),
  pages: (record) => [{ name: data.name, url: data.page(record) }, { name: host.name, url: host.page(record) }],
  async plan(o) {
    const [d, p] = await Promise.all([data.plan(o), host.plan(null, o.extra)]);
    return join(d, p);
  },
  async open(record, saved): Promise<Session> {
    const d = await data.open(record, saved);
    // Opened when the pages' turn comes: bringing notes back asks nothing of the page host.
    const onHost = async <T>(fn: (h: Awaited<ReturnType<PageHost['open']>>) => Promise<T>): Promise<T> => {
      const h = await host.open(record, null, saved);
      try {
        return await fn(h);
      } finally {
        h.close();
      }
    };
    return {
      async prepare(o, step) {
        await host.ready?.(record);
        await d.prepare(o, step);
      },
      setPeople: (o) => d.setPeople(o),
      notes: d.notes,
      data: () => d.data(),
      async publish(o, step) {
        const { page, connect } = await d.pageData(step);
        await onHost((h) => h.publish({ files: o.build(page), spa: o.spa, headers: appHeaders(connect, o.code) }, step));
        await d.look();
      },
      async remove(step) {
        if (record.made.site) await onHost((h) => h.remove(step));
        await d.remove(step);
      },
      look: () => d.look(),
      close: () => d.close(),
    };
  },
  leaves: data.leaves,
  leavesIn: data.name,
});

/** A page host by itself: a site has no notes, no people and no sign-in. */
export const alone = (host: PageHost): Provider => ({
  id: host.id,
  name: host.aloneName ?? host.name,
  kinds: ['site'],
  install: host.install,
  signIn: host.signIn,
  script: '',
  form: { signIn: '', emails: '', project: host.teamLabel, files: host.files, fields: host.fields },
  state: () => host.state(),
  projects: (account) => host.teams(account),
  newId: host.newId,
  address: async ({ id }) => host.address(id),
  pages: (record) => [{ name: host.name, url: host.page(record) }],
  plan: ({ project, extra }) => host.plan(project, extra),
  async open(record, saved): Promise<Session> {
    const h = await host.open(record, record.project, saved);
    const none = async (): Promise<never> => {
      throw new Error(`${host.name} keeps no notes.`);
    };
    return {
      prepare: none,
      setPeople: none,
      data: none,
      notes: { list: none, put: none, remove: none },
      publish: (o, step) => h.publish({ files: o.build(null), spa: o.spa, headers: { 'X-Content-Type-Options': 'nosniff' } }, step),
      remove: (step) => h.remove(step),
      close: () => h.close(),
    };
  },
  leaves: () => [],
});
