// What an item says it can do: a plugin's manifest `permissions`, a vault app's app.md frontmatter, and the remote
// files a theme's stylesheet loads. No Node or DOM calls.
import { parse as parseYaml } from 'yaml';
import { isText } from './rules.js';

const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const unique = (values) => [...new Set(values.filter(isText))].sort();

export const capability = (id, details, source) => ({ id, detail: unique(details).join(', '), source });

/** app.md's frontmatter, or throws saying why there is none. */
export function frontmatter(text) {
  const m = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/.exec(text);
  if (!m) throw new Error('has no frontmatter');
  const data = parseYaml(m[1]);
  if (!object(data)) throw new Error('its frontmatter is not a list of fields');
  return data;
}

const NET = /^net:(\*|(\*\.)?[A-Za-z0-9.-]+(:\d+)?)$/;
const PLAIN = { 'fs:vault': 'vault', shell: 'shell', 'agent:tools': 'agent' };

/**
 * A plugin's `permissions`. None declared means full access.
 * @returns {{ capabilities: object[], problem: string | null }}
 */
export function pluginCapabilities(manifest) {
  const { permissions } = manifest;
  if (permissions === undefined) return { capabilities: [capability('full-access', ['No declared permissions'], 'declared')], problem: null };
  if (!Array.isArray(permissions)) return { capabilities: [], problem: 'permissions must be a list' };
  const bad = permissions.filter((p) => typeof p !== 'string' || !(Object.hasOwn(PLAIN, p) || NET.test(p)));
  const hosts = permissions.filter((p) => typeof p === 'string' && NET.test(p)).map((p) => p.slice('net:'.length));
  const capabilities = [
    ...(hosts.length ? [capability('network', hosts, 'declared')] : []),
    ...Object.entries(PLAIN).filter(([p]) => permissions.includes(p)).map(([, id]) => capability(id, [], 'declared')),
  ];
  return { capabilities, problem: bad.length ? `unknown permission: ${bad.map(String).join(', ')}` : null };
}

/** What a vault app may list under `permissions` (docs/dev/vault-apps.md). */
export const APP_PERMISSIONS = ['network', 'clipboard', 'notifications', 'camera', 'microphone', 'location', 'screen', 'devices', 'fullscreen', 'popups', 'storage', 'eval', 'folders'];

/** `[{ name, hosts }]` or `[name]`, as names. */
const names = (v) => list(v).map((x) => (object(x) ? String(x.name ?? x.id ?? '') : String(x)));
const hostsOf = (v) => list(v).flatMap((x) => (object(x) ? list(x.hosts) : []));
const netHosts = (v) => list(v).map((x) => (object(x) ? String(x.host ?? x.url ?? '') : String(x)));

/** What app.md's frontmatter asks for. */
export function appCapabilities(app) {
  const out = [];
  const permissions = list(app.permissions).map(String);
  const apis = object(app.provides?.api) ? Object.values(app.provides.api).filter(object) : [];
  const hosts = [...netHosts(app.net), ...hostsOf(app.secrets), ...apis.flatMap((a) => netHosts(a.net))];
  if (hosts.length || permissions.includes('network')) out.push(capability('network', hosts.length ? hosts : ['Any host the user allows'], 'declared'));
  const secrets = [...names(app.secrets), ...apis.flatMap((a) => names(a.secrets))];
  if (secrets.length) out.push(capability('secrets', secrets, 'declared'));
  const vault = object(app.vault) ? app.vault : {};
  const globs = ['read', 'write'].filter((k) => list(vault[k]).length).map((k) => `${k}: ${unique(list(vault[k]).map(String)).join(', ')}`);
  if (globs.length) out.push({ id: 'vault', detail: globs.join('; '), source: 'declared' });
  const connectors = object(app.connectors) ? Object.keys(app.connectors) : names(app.connectors);
  if (connectors.length) out.push(capability('connectors', connectors, 'declared'));
  for (const p of unique(permissions)) if (p !== 'network' && APP_PERMISSIONS.includes(p)) out.push(capability(p, [], 'declared'));
  return out;
}

const REMOTE_URL = /url\(\s*(?:["']\s*)?((?:https?:)?\/\/[^"')\s]+)/gi;
const REMOTE_IMPORT = /@import\s+(?:"|')\s*((?:https?:)?\/\/[^"'\s]+)/gi;

/** A stylesheet without its comments; an unclosed one runs to the end. */
function withoutComments(css) {
  const out = [];
  let at = 0;
  for (let open = css.indexOf('/*'); open >= 0; open = css.indexOf('/*', at)) {
    out.push(css.slice(at, open));
    const end = css.indexOf('*/', open + 2);
    at = end < 0 ? css.length : end + 2;
  }
  return [...out, css.slice(at)].join(' ');
}

/** The hosts a stylesheet loads files from. */
export function remoteStyleHosts(css) {
  const bare = withoutComments(css);
  return unique([REMOTE_URL, REMOTE_IMPORT].flatMap((re) => [...bare.matchAll(re)].map((m) => m[1].replace(/^(https?:)?\/\//i, '').split(/[/?#]/)[0])));
}
