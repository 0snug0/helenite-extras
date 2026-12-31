"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/accounts.ts
var accounts_exports = {};
__export(accounts_exports, {
  accountsOf: () => accountsOf,
  default: () => DeployAccounts,
  methods: () => methods
});
module.exports = __toCommonJS(accounts_exports);
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/cloudflare-token.ts
var API = "https://api.cloudflare.com/client/v4";
var ID = "[0-9a-f-]{32,36}";
var ALLOWED = {
  GET: new RegExp(`^/(access/(organizations|identity_providers|apps(/${ID})?)|d1/database(/${ID})?|workers/(subdomain|domains|scripts/[a-z0-9-]+/settings)|zones(/${ID}/dns_records)?)$`),
  POST: new RegExp(`^/(access/(identity_providers|apps)|d1/database(/${ID}/query)?)$`),
  PUT: new RegExp(`^/access/apps/${ID}/policies/${ID}$`),
  DELETE: new RegExp(`^/(access/(identity_providers|apps)/${ID}|d1/database/${ID}|workers/domains/[0-9a-zA-Z-]+)$`)
};
function requestUrl(r, accountId2) {
  if (!ALLOWED[r.method]?.test(r.path)) throw new Error(`Deploy does not ask Cloudflare for ${r.method} ${r.path}.`);
  if (!/^[0-9a-f]{32}$/.test(accountId2)) throw new Error("This Cloudflare account has no valid account id. Connect it again.");
  const query = new URLSearchParams(r.query ?? {}).toString();
  return `${API}${r.path.startsWith("/zones") ? "" : `/accounts/${accountId2}`}${r.path}${query ? `?${query}` : ""}`;
}
var PERMISSIONS = [
  "Account: Access: Apps and Policies, Edit",
  "Account: Access: Organizations, Identity Providers, and Groups, Edit",
  "Account: D1, Edit",
  "Account: Workers product, Editor role"
];
var DOMAIN_PERMISSIONS = ["Zone: Zone, Read", "Zone: DNS, Read", "Zone: Workers Routes, Edit"];
var TOKEN_PAGE = "https://dash.cloudflare.com/?to=/:account/api-tokens";

// src/http.ts
var import_node_https = __toESM(require("https"), 1);
var ask = (url, headers = {}) => new Promise((resolve, reject) => {
  const req = import_node_https.default.get(url, { headers: { "user-agent": "Helenite-Deploy/0.1", ...headers }, timeout: 2e4 }, (res) => {
    const parts = [];
    res.on("data", (p) => parts.push(p));
    res.on("error", reject);
    res.on("end", () => resolve({ status: res.statusCode ?? 0, location: res.headers.location ?? null, text: Buffer.concat(parts).toString("utf8") }));
  });
  req.on("timeout", () => req.destroy(new Error("No answer in 20 seconds.")));
  req.on("error", reject);
});

// src/accounts.ts
var accountId = (a) => String(a.config?.accountId ?? "");
async function accountsOf(token, request = ask) {
  const res = await request(`${API}/accounts`, { authorization: `Bearer ${token}` });
  let said = null;
  try {
    said = JSON.parse(res.text);
  } catch {
  }
  if (res.status !== 200 || !said?.success) throw new Error(said?.errors?.[0]?.message ? `Cloudflare refused the token: ${said.errors[0].message}` : `Cloudflare answered ${res.status}. Try again in a minute.`);
  return (said.result ?? []).map((a) => ({ id: String(a.id), name: String(a.name) }));
}
var methods = {
  /** Which Cloudflare account the token is for. */
  async account(a) {
    return { id: accountId(a), name: String(a.config?.accountName ?? "") };
  },
  async request(a, ctx, r) {
    const res = await ctx.fetch({
      url: requestUrl(r, accountId(a)),
      method: r.method,
      headers: { authorization: "Bearer {{secret:TOKEN}}", ...r.body === void 0 ? {} : { "content-type": "application/json" } },
      ...r.body === void 0 ? {} : { body: JSON.stringify(r.body) }
    });
    return { status: res.status, text: res.text, retryAfter: Number(res.headers["retry-after"]) || 0 };
  }
};
function connect(el, ctx) {
  const list = (title, items) => {
    el.createEl("p", { text: title });
    const ul = el.createEl("ul");
    for (const text of items) ul.createEl("li", { text });
  };
  list("Make an API token in Cloudflare with these permissions, for the one account you use:", PERMISSIONS);
  list("For your own domain, also:", DOMAIN_PERMISSIONS);
  import_helenite.ui.button(el.createEl("p"), { text: "Open Cloudflare\u2019s token page", icon: "arrow-up-right", onClick: () => void window.open(TOKEN_PAGE) });
  const token = import_helenite.ui.field(el, { label: "Token", hint: "Kept in your keychain. No project or agent can read it.", fill: true });
  const input = import_helenite.ui.textInput(token.control, { secret: true, onInput: () => token.setError(null) });
  const pick = el.createDiv();
  let chosen = "";
  const save = import_helenite.ui.button(el, { text: ctx.accountId ? "Save" : "Connect", variant: "primary", onClick: async () => {
    const value = input.value.trim();
    if (!value) return token.setError("Paste the token.");
    save.setDisabled(true);
    try {
      const all = await accountsOf(value);
      if (!all.length) throw new Error("This token reaches no account. Make it for the account you use.");
      const one = all.length === 1 ? all[0] : all.find((a) => a.id === chosen);
      if (!one) {
        pick.empty();
        const f = import_helenite.ui.field(pick, { label: "Account", hint: "The token reaches more than one." });
        chosen = all[0].id;
        import_helenite.ui.dropdown(f.control, { label: "Account", options: all.map((a) => ({ value: a.id, text: a.name })), value: chosen, onChange: (v) => chosen = v });
        return;
      }
      await ctx.save({ identity: one.id, label: `Cloudflare (${one.name})`, config: { accountId: one.id, accountName: one.name }, secrets: { TOKEN: value }, held: ["apps.manage"] });
    } catch (e) {
      token.setError(e.message);
    } finally {
      save.setDisabled(false);
    }
  } });
}
var DeployAccounts = class extends import_obsidian.Plugin {
  onload() {
    this.registerAccountType({ type: "cloudflare", name: "Cloudflare", description: "A token for Deploy: who can open your apps, and their notes", icon: "cloud", connect, methods });
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  accountsOf,
  methods
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2FjY291bnRzLnRzIiwgIi4uL3NyYy9jbG91ZGZsYXJlLXRva2VuLnRzIiwgIi4uL3NyYy9odHRwLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgYWNjb3VudC10eXBlIGVudHJ5IChgaGVsZW5pdGUuYWNjb3VudHMubWFpbmApOiBhIENsb3VkZmxhcmUgQVBJIHRva2VuLCBrZXB0IGluIHRoZSBrZXljaGFpbiBieSBIZWxlbml0ZS4gSXQgbG9hZHMgaW5cbi8vIGV2ZXJ5IHdpbmRvdyB3aGlsZSB0aGUgcGx1Z2luIGlzIG9uIGZvciBhbGwgcHJvamVjdHMuIFJlcXVlc3RzIGNhcnJ5IGB7e3NlY3JldDpUT0tFTn19YCwgd2hpY2ggSGVsZW5pdGUgZmlsbHMgaW4uXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IEFQSSwgRE9NQUlOX1BFUk1JU1NJT05TLCBQRVJNSVNTSU9OUywgcmVxdWVzdFVybCwgVE9LRU5fUEFHRSwgdHlwZSBBcGlSZXF1ZXN0IH0gZnJvbSAnLi9jbG91ZGZsYXJlLXRva2VuJztcbmltcG9ydCB7IGFzayB9IGZyb20gJy4vaHR0cCc7XG5cbmludGVyZmFjZSBTdG9yZWQgeyBjb25maWc/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9XG5pbnRlcmZhY2UgQ2FsbHMgeyBmZXRjaChyOiB7IHVybDogc3RyaW5nOyBtZXRob2Q6IHN0cmluZzsgaGVhZGVyczogUmVjb3JkPHN0cmluZywgc3RyaW5nPjsgYm9keT86IHN0cmluZyB9KTogUHJvbWlzZTx7IHN0YXR1czogbnVtYmVyOyB0ZXh0OiBzdHJpbmc7IGhlYWRlcnM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gfT4gfVxuXG5jb25zdCBhY2NvdW50SWQgPSAoYTogU3RvcmVkKSA9PiBTdHJpbmcoYS5jb25maWc/LmFjY291bnRJZCA/PyAnJyk7XG5cbi8qKiBUaGUgYWNjb3VudHMgYSB0b2tlbiBjYW4gc2VlLiBUaHJvd3Mgd2hlbiBDbG91ZGZsYXJlIHJlZnVzZXMgdGhlIHRva2VuLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGFjY291bnRzT2YodG9rZW46IHN0cmluZywgcmVxdWVzdCA9IGFzayk6IFByb21pc2U8eyBpZDogc3RyaW5nOyBuYW1lOiBzdHJpbmcgfVtdPiB7XG4gIGNvbnN0IHJlcyA9IGF3YWl0IHJlcXVlc3QoYCR7QVBJfS9hY2NvdW50c2AsIHsgYXV0aG9yaXphdGlvbjogYEJlYXJlciAke3Rva2VufWAgfSk7XG4gIGxldCBzYWlkOiBhbnkgPSBudWxsO1xuICB0cnkge1xuICAgIHNhaWQgPSBKU09OLnBhcnNlKHJlcy50ZXh0KTtcbiAgfSBjYXRjaCB7fVxuICBpZiAocmVzLnN0YXR1cyAhPT0gMjAwIHx8ICFzYWlkPy5zdWNjZXNzKSB0aHJvdyBuZXcgRXJyb3Ioc2FpZD8uZXJyb3JzPy5bMF0/Lm1lc3NhZ2UgPyBgQ2xvdWRmbGFyZSByZWZ1c2VkIHRoZSB0b2tlbjogJHtzYWlkLmVycm9yc1swXS5tZXNzYWdlfWAgOiBgQ2xvdWRmbGFyZSBhbnN3ZXJlZCAke3Jlcy5zdGF0dXN9LiBUcnkgYWdhaW4gaW4gYSBtaW51dGUuYCk7XG4gIHJldHVybiAoc2FpZC5yZXN1bHQgPz8gW10pLm1hcCgoYTogYW55KSA9PiAoeyBpZDogU3RyaW5nKGEuaWQpLCBuYW1lOiBTdHJpbmcoYS5uYW1lKSB9KSk7XG59XG5cbmV4cG9ydCBjb25zdCBtZXRob2RzID0ge1xuICAvKiogV2hpY2ggQ2xvdWRmbGFyZSBhY2NvdW50IHRoZSB0b2tlbiBpcyBmb3IuICovXG4gIGFzeW5jIGFjY291bnQoYTogU3RvcmVkKSB7XG4gICAgcmV0dXJuIHsgaWQ6IGFjY291bnRJZChhKSwgbmFtZTogU3RyaW5nKGEuY29uZmlnPy5hY2NvdW50TmFtZSA/PyAnJykgfTtcbiAgfSxcbiAgYXN5bmMgcmVxdWVzdChhOiBTdG9yZWQsIGN0eDogQ2FsbHMsIHI6IEFwaVJlcXVlc3QpIHtcbiAgICBjb25zdCByZXMgPSBhd2FpdCBjdHguZmV0Y2goe1xuICAgICAgdXJsOiByZXF1ZXN0VXJsKHIsIGFjY291bnRJZChhKSksXG4gICAgICBtZXRob2Q6IHIubWV0aG9kLFxuICAgICAgaGVhZGVyczogeyBhdXRob3JpemF0aW9uOiAnQmVhcmVyIHt7c2VjcmV0OlRPS0VOfX0nLCAuLi4oci5ib2R5ID09PSB1bmRlZmluZWQgPyB7fSA6IHsgJ2NvbnRlbnQtdHlwZSc6ICdhcHBsaWNhdGlvbi9qc29uJyB9KSB9LFxuICAgICAgLi4uKHIuYm9keSA9PT0gdW5kZWZpbmVkID8ge30gOiB7IGJvZHk6IEpTT04uc3RyaW5naWZ5KHIuYm9keSkgfSksXG4gICAgfSk7XG4gICAgcmV0dXJuIHsgc3RhdHVzOiByZXMuc3RhdHVzLCB0ZXh0OiByZXMudGV4dCwgcmV0cnlBZnRlcjogTnVtYmVyKHJlcy5oZWFkZXJzWydyZXRyeS1hZnRlciddKSB8fCAwIH07XG4gIH0sXG59O1xuXG5mdW5jdGlvbiBjb25uZWN0KGVsOiBIVE1MRWxlbWVudCwgY3R4OiB7IGFjY291bnRJZD86IHN0cmluZzsgc2F2ZShvOiBvYmplY3QpOiBQcm9taXNlPHVua25vd24+IH0pOiB2b2lkIHtcbiAgY29uc3QgbGlzdCA9ICh0aXRsZTogc3RyaW5nLCBpdGVtczogc3RyaW5nW10pID0+IHtcbiAgICBlbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGl0bGUgfSk7XG4gICAgY29uc3QgdWwgPSBlbC5jcmVhdGVFbCgndWwnKTtcbiAgICBmb3IgKGNvbnN0IHRleHQgb2YgaXRlbXMpIHVsLmNyZWF0ZUVsKCdsaScsIHsgdGV4dCB9KTtcbiAgfTtcbiAgbGlzdCgnTWFrZSBhbiBBUEkgdG9rZW4gaW4gQ2xvdWRmbGFyZSB3aXRoIHRoZXNlIHBlcm1pc3Npb25zLCBmb3IgdGhlIG9uZSBhY2NvdW50IHlvdSB1c2U6JywgUEVSTUlTU0lPTlMpO1xuICBsaXN0KCdGb3IgeW91ciBvd24gZG9tYWluLCBhbHNvOicsIERPTUFJTl9QRVJNSVNTSU9OUyk7XG4gIHVpLmJ1dHRvbihlbC5jcmVhdGVFbCgncCcpLCB7IHRleHQ6ICdPcGVuIENsb3VkZmxhcmVcdTIwMTlzIHRva2VuIHBhZ2UnLCBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHdpbmRvdy5vcGVuKFRPS0VOX1BBR0UpIH0pO1xuICBjb25zdCB0b2tlbiA9IHVpLmZpZWxkKGVsLCB7IGxhYmVsOiAnVG9rZW4nLCBoaW50OiAnS2VwdCBpbiB5b3VyIGtleWNoYWluLiBObyBwcm9qZWN0IG9yIGFnZW50IGNhbiByZWFkIGl0LicsIGZpbGw6IHRydWUgfSk7XG4gIGNvbnN0IGlucHV0ID0gdWkudGV4dElucHV0KHRva2VuLmNvbnRyb2wsIHsgc2VjcmV0OiB0cnVlLCBvbklucHV0OiAoKSA9PiB0b2tlbi5zZXRFcnJvcihudWxsKSB9KTtcbiAgY29uc3QgcGljayA9IGVsLmNyZWF0ZURpdigpO1xuICBsZXQgY2hvc2VuID0gJyc7XG4gIGNvbnN0IHNhdmUgPSB1aS5idXR0b24oZWwsIHsgdGV4dDogY3R4LmFjY291bnRJZCA/ICdTYXZlJyA6ICdDb25uZWN0JywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgY29uc3QgdmFsdWUgPSBpbnB1dC52YWx1ZS50cmltKCk7XG4gICAgaWYgKCF2YWx1ZSkgcmV0dXJuIHRva2VuLnNldEVycm9yKCdQYXN0ZSB0aGUgdG9rZW4uJyk7XG4gICAgc2F2ZS5zZXREaXNhYmxlZCh0cnVlKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgYWxsID0gYXdhaXQgYWNjb3VudHNPZih2YWx1ZSk7XG4gICAgICBpZiAoIWFsbC5sZW5ndGgpIHRocm93IG5ldyBFcnJvcignVGhpcyB0b2tlbiByZWFjaGVzIG5vIGFjY291bnQuIE1ha2UgaXQgZm9yIHRoZSBhY2NvdW50IHlvdSB1c2UuJyk7XG4gICAgICBjb25zdCBvbmUgPSBhbGwubGVuZ3RoID09PSAxID8gYWxsWzBdIDogYWxsLmZpbmQoKGEpID0+IGEuaWQgPT09IGNob3Nlbik7XG4gICAgICBpZiAoIW9uZSkge1xuICAgICAgICBwaWNrLmVtcHR5KCk7XG4gICAgICAgIGNvbnN0IGYgPSB1aS5maWVsZChwaWNrLCB7IGxhYmVsOiAnQWNjb3VudCcsIGhpbnQ6ICdUaGUgdG9rZW4gcmVhY2hlcyBtb3JlIHRoYW4gb25lLicgfSk7XG4gICAgICAgIGNob3NlbiA9IGFsbFswXSEuaWQ7XG4gICAgICAgIHVpLmRyb3Bkb3duKGYuY29udHJvbCwgeyBsYWJlbDogJ0FjY291bnQnLCBvcHRpb25zOiBhbGwubWFwKChhKSA9PiAoeyB2YWx1ZTogYS5pZCwgdGV4dDogYS5uYW1lIH0pKSwgdmFsdWU6IGNob3Nlbiwgb25DaGFuZ2U6ICh2KSA9PiAoY2hvc2VuID0gdikgfSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGF3YWl0IGN0eC5zYXZlKHsgaWRlbnRpdHk6IG9uZS5pZCwgbGFiZWw6IGBDbG91ZGZsYXJlICgke29uZS5uYW1lfSlgLCBjb25maWc6IHsgYWNjb3VudElkOiBvbmUuaWQsIGFjY291bnROYW1lOiBvbmUubmFtZSB9LCBzZWNyZXRzOiB7IFRPS0VOOiB2YWx1ZSB9LCBoZWxkOiBbJ2FwcHMubWFuYWdlJ10gfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdG9rZW4uc2V0RXJyb3IoKGUgYXMgRXJyb3IpLm1lc3NhZ2UpO1xuICAgIH0gZmluYWxseSB7XG4gICAgICBzYXZlLnNldERpc2FibGVkKGZhbHNlKTtcbiAgICB9XG4gIH0gfSk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIERlcGxveUFjY291bnRzIGV4dGVuZHMgUGx1Z2luIHtcbiAgb25sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0ZXJBY2NvdW50VHlwZSh7IHR5cGU6ICdjbG91ZGZsYXJlJywgbmFtZTogJ0Nsb3VkZmxhcmUnLCBkZXNjcmlwdGlvbjogJ0EgdG9rZW4gZm9yIERlcGxveTogd2hvIGNhbiBvcGVuIHlvdXIgYXBwcywgYW5kIHRoZWlyIG5vdGVzJywgaWNvbjogJ2Nsb3VkJywgY29ubmVjdCwgbWV0aG9kcyB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgdGhlIHN0b3JlZCBDbG91ZGZsYXJlIHRva2VuIGlzIHVzZWQgZm9yLiBhY2NvdW50cy50cyBvZmZlcnMgaXQgdG8gdGhlIHBsdWdpbiBhcyBhbiBhY2NvdW50IHR5cGU7IHJlcXVlc3RzIG5hbWUgYW5cbi8vIGFjY291bnQncyB0aGluZ3Mgd2l0aG91dCBpdHMgaWQsIGFuZCBvbmx5IHRoZSBvbmVzIGxpc3RlZCBoZXJlIGdvIG91dC5cblxuLyoqIGA8cGx1Z2luIGlkPjo8dHlwZT5gLCBhcyBIZWxlbml0ZSBuYW1lcyBpdC4gKi9cbmV4cG9ydCBjb25zdCBDTE9VREZMQVJFX0FDQ09VTlQgPSAnZGVwbG95OmNsb3VkZmxhcmUnO1xuZXhwb3J0IGNvbnN0IEFQSSA9ICdodHRwczovL2FwaS5jbG91ZGZsYXJlLmNvbS9jbGllbnQvdjQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEFwaVJlcXVlc3Qge1xuICBtZXRob2Q6ICdHRVQnIHwgJ1BPU1QnIHwgJ1BVVCcgfCAnREVMRVRFJztcbiAgLyoqIGAvYWNjZXNzL2FwcHNgIGZvciB0aGUgYWNjb3VudCdzIG93biwgb3IgYC96b25lc1x1MjAyNmAuICovXG4gIHBhdGg6IHN0cmluZztcbiAgcXVlcnk/OiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+O1xuICBib2R5PzogdW5rbm93bjtcbn1cblxuY29uc3QgSUQgPSAnWzAtOWEtZi1dezMyLDM2fSc7XG5jb25zdCBBTExPV0VEOiBSZWNvcmQ8QXBpUmVxdWVzdFsnbWV0aG9kJ10sIFJlZ0V4cD4gPSB7XG4gIEdFVDogbmV3IFJlZ0V4cChgXi8oYWNjZXNzLyhvcmdhbml6YXRpb25zfGlkZW50aXR5X3Byb3ZpZGVyc3xhcHBzKC8ke0lEfSk/KXxkMS9kYXRhYmFzZSgvJHtJRH0pP3x3b3JrZXJzLyhzdWJkb21haW58ZG9tYWluc3xzY3JpcHRzL1thLXowLTktXSsvc2V0dGluZ3MpfHpvbmVzKC8ke0lEfS9kbnNfcmVjb3Jkcyk/KSRgKSxcbiAgUE9TVDogbmV3IFJlZ0V4cChgXi8oYWNjZXNzLyhpZGVudGl0eV9wcm92aWRlcnN8YXBwcyl8ZDEvZGF0YWJhc2UoLyR7SUR9L3F1ZXJ5KT8pJGApLFxuICBQVVQ6IG5ldyBSZWdFeHAoYF4vYWNjZXNzL2FwcHMvJHtJRH0vcG9saWNpZXMvJHtJRH0kYCksXG4gIERFTEVURTogbmV3IFJlZ0V4cChgXi8oYWNjZXNzLyhpZGVudGl0eV9wcm92aWRlcnN8YXBwcykvJHtJRH18ZDEvZGF0YWJhc2UvJHtJRH18d29ya2Vycy9kb21haW5zL1swLTlhLXpBLVotXSspJGApLFxufTtcblxuZXhwb3J0IGZ1bmN0aW9uIHJlcXVlc3RVcmwocjogQXBpUmVxdWVzdCwgYWNjb3VudElkOiBzdHJpbmcpOiBzdHJpbmcge1xuICBpZiAoIUFMTE9XRURbci5tZXRob2RdPy50ZXN0KHIucGF0aCkpIHRocm93IG5ldyBFcnJvcihgRGVwbG95IGRvZXMgbm90IGFzayBDbG91ZGZsYXJlIGZvciAke3IubWV0aG9kfSAke3IucGF0aH0uYCk7XG4gIGlmICghL15bMC05YS1mXXszMn0kLy50ZXN0KGFjY291bnRJZCkpIHRocm93IG5ldyBFcnJvcignVGhpcyBDbG91ZGZsYXJlIGFjY291bnQgaGFzIG5vIHZhbGlkIGFjY291bnQgaWQuIENvbm5lY3QgaXQgYWdhaW4uJyk7XG4gIGNvbnN0IHF1ZXJ5ID0gbmV3IFVSTFNlYXJjaFBhcmFtcyhyLnF1ZXJ5ID8/IHt9KS50b1N0cmluZygpO1xuICByZXR1cm4gYCR7QVBJfSR7ci5wYXRoLnN0YXJ0c1dpdGgoJy96b25lcycpID8gJycgOiBgL2FjY291bnRzLyR7YWNjb3VudElkfWB9JHtyLnBhdGh9JHtxdWVyeSA/IGA/JHtxdWVyeX1gIDogJyd9YDtcbn1cblxuLyoqIFRoZSBwZXJtaXNzaW9ucyB0aGUgdG9rZW4gbmVlZHMsIGFzIENsb3VkZmxhcmUncyB0b2tlbiBwYWdlIG5hbWVzIHRoZW0uICovXG5leHBvcnQgY29uc3QgUEVSTUlTU0lPTlMgPSBbXG4gICdBY2NvdW50OiBBY2Nlc3M6IEFwcHMgYW5kIFBvbGljaWVzLCBFZGl0JyxcbiAgJ0FjY291bnQ6IEFjY2VzczogT3JnYW5pemF0aW9ucywgSWRlbnRpdHkgUHJvdmlkZXJzLCBhbmQgR3JvdXBzLCBFZGl0JyxcbiAgJ0FjY291bnQ6IEQxLCBFZGl0JyxcbiAgJ0FjY291bnQ6IFdvcmtlcnMgcHJvZHVjdCwgRWRpdG9yIHJvbGUnLFxuXTtcbmV4cG9ydCBjb25zdCBET01BSU5fUEVSTUlTU0lPTlMgPSBbJ1pvbmU6IFpvbmUsIFJlYWQnLCAnWm9uZTogRE5TLCBSZWFkJywgJ1pvbmU6IFdvcmtlcnMgUm91dGVzLCBFZGl0J107XG4vKiogQ2xvdWRmbGFyZSdzIG93biBsaW5rIHRvIHRoZSB0b2tlbiBwYWdlIG9mIHRoZSBhY2NvdW50IHRoYXQgaXMgb3BlbiB0aGVyZS4gKi9cbmV4cG9ydCBjb25zdCBUT0tFTl9QQUdFID0gJ2h0dHBzOi8vZGFzaC5jbG91ZGZsYXJlLmNvbS8/dG89LzphY2NvdW50L2FwaS10b2tlbnMnO1xuIiwgIi8vIE9uZSByZXF1ZXN0IGFzIGFueW9uZSBvbiB0aGUgaW50ZXJuZXQgd291bGQgbWFrZSBpdDogbm8gc2lnbi1pbiwgbm8gY29va2llcywgYW5kIGEgcmVkaXJlY3QgaXMgYW4gYW5zd2VyLCBub3QgZm9sbG93ZWQuXG4vLyBUaGUgd2luZG93J3Mgb3duIGBmZXRjaGAgY2Fubm90IHJlYWQgd2hhdCBhbm90aGVyIHNpdGUgYW5zd2Vycywgc28gdGhpcyBnb2VzIHRocm91Z2ggTm9kZS5cbmltcG9ydCBodHRwIGZyb20gJ25vZGU6aHR0cCc7XG5pbXBvcnQgaHR0cHMgZnJvbSAnbm9kZTpodHRwcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQW5zd2VyIHtcbiAgc3RhdHVzOiBudW1iZXI7XG4gIGxvY2F0aW9uOiBzdHJpbmcgfCBudWxsO1xuICB0ZXh0OiBzdHJpbmc7XG59XG5leHBvcnQgdHlwZSBBc2sgPSAodXJsOiBzdHJpbmcsIGhlYWRlcnM/OiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+KSA9PiBQcm9taXNlPEFuc3dlcj47XG5cbmV4cG9ydCBjb25zdCBhc2s6IEFzayA9ICh1cmwsIGhlYWRlcnMgPSB7fSkgPT5cbiAgbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGNvbnN0IHJlcSA9IGh0dHBzLmdldCh1cmwsIHsgaGVhZGVyczogeyAndXNlci1hZ2VudCc6ICdIZWxlbml0ZS1EZXBsb3kvMC4xJywgLi4uaGVhZGVycyB9LCB0aW1lb3V0OiAyMF8wMDAgfSwgKHJlcykgPT4ge1xuICAgICAgY29uc3QgcGFydHM6IEJ1ZmZlcltdID0gW107XG4gICAgICByZXMub24oJ2RhdGEnLCAocDogQnVmZmVyKSA9PiBwYXJ0cy5wdXNoKHApKTtcbiAgICAgIHJlcy5vbignZXJyb3InLCByZWplY3QpO1xuICAgICAgcmVzLm9uKCdlbmQnLCAoKSA9PiByZXNvbHZlKHsgc3RhdHVzOiByZXMuc3RhdHVzQ29kZSA/PyAwLCBsb2NhdGlvbjogcmVzLmhlYWRlcnMubG9jYXRpb24gPz8gbnVsbCwgdGV4dDogQnVmZmVyLmNvbmNhdChwYXJ0cykudG9TdHJpbmcoJ3V0ZjgnKSB9KSk7XG4gICAgfSk7XG4gICAgcmVxLm9uKCd0aW1lb3V0JywgKCkgPT4gcmVxLmRlc3Ryb3kobmV3IEVycm9yKCdObyBhbnN3ZXIgaW4gMjAgc2Vjb25kcy4nKSkpO1xuICAgIHJlcS5vbignZXJyb3InLCByZWplY3QpO1xuICB9KTtcblxuLyoqIFNlbmRzIGEgZmlsZSB0byBhbiB1cGxvYWQgYWRkcmVzcyBhIHByb3ZpZGVyIGdhdmUsIHdoaWNoIGNhcnJpZXMgaXRzIG93biBwZXJtaXNzaW9uLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHVwbG9hZCh1cmw6IHN0cmluZywgYnl0ZXM6IEJ1ZmZlcik6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCB0byA9IG5ldyBVUkwodXJsKTtcbiAgLy8gUGxhaW4gaHR0cCBvbmx5IG9uIHRoaXMgY29tcHV0ZXIsIHdoZXJlIHRoZSB0ZXN0cyBzdGFuZCBpbiBmb3IgdGhlIHByb3ZpZGVyLlxuICBjb25zdCBzZW5kID0gdG8ucHJvdG9jb2wgPT09ICdodHRwOicgJiYgdG8uaG9zdG5hbWUgPT09ICcxMjcuMC4wLjEnID8gaHR0cC5yZXF1ZXN0IDogaHR0cHMucmVxdWVzdDtcbiAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBjb25zdCByZXEgPSBzZW5kKHRvLCB7IG1ldGhvZDogJ1BVVCcsIGhlYWRlcnM6IHsgJ2NvbnRlbnQtbGVuZ3RoJzogYnl0ZXMubGVuZ3RoLCAnY29udGVudC10eXBlJzogJ2FwcGxpY2F0aW9uL3ppcCcgfSwgdGltZW91dDogMTIwXzAwMCB9LCAocmVzKSA9PiB7XG4gICAgICByZXMucmVzdW1lKCk7XG4gICAgICByZXMub24oJ2Vycm9yJywgcmVqZWN0KTtcbiAgICAgIHJlcy5vbignZW5kJywgKCkgPT4gKHJlcy5zdGF0dXNDb2RlISA8IDMwMCA/IHJlc29sdmUoKSA6IHJlamVjdChuZXcgRXJyb3IoYFRoZSB1cGxvYWQgd2FzIHJlZnVzZWQgKCR7cmVzLnN0YXR1c0NvZGV9KS5gKSkpKTtcbiAgICB9KTtcbiAgICByZXEub24oJ3RpbWVvdXQnLCAoKSA9PiByZXEuZGVzdHJveShuZXcgRXJyb3IoJ1RoZSB1cGxvYWQgZ290IG5vIGFuc3dlciBpbiB0d28gbWludXRlcy4nKSkpO1xuICAgIHJlcS5vbignZXJyb3InLCByZWplY3QpO1xuICAgIHJlcS5lbmQoYnl0ZXMpO1xuICB9KTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBRUEsc0JBQXVCO0FBQ3ZCLHNCQUFtQjs7O0FDRVosSUFBTSxNQUFNO0FBVW5CLElBQU0sS0FBSztBQUNYLElBQU0sVUFBZ0Q7QUFBQSxFQUNwRCxLQUFLLElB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USxtQkFBRyxVQUFVLE1BQU0sU0FBUyxFQUFFLFFBQVEsTUFBTSxTQUFTLE1BQU0sTUFBTSxTQUFTLElBQUksRUFBRSxDQUFDO0FBQy9GLFFBQU0sT0FBTyxHQUFHLFVBQVU7QUFDMUIsTUFBSSxTQUFTO0FBQ2IsUUFBTSxPQUFPLG1CQUFHLE9BQU8sSUFBSSxFQUFFLE1BQU0sSUFBSSxZQUFZLFNBQVMsV0FBVyxTQUFTLFdBQVcsU0FBUyxZQUFZO0FBQzlHLFVBQU0sUUFBUSxNQUFNLE1BQU0sS0FBSztBQUMvQixRQUFJLENBQUMsTUFBTyxRQUFPLE1BQU0sU0FBUyxrQkFBa0I7QUFDcEQsU0FBSyxZQUFZLElBQUk7QUFDckIsUUFBSTtBQUNGLFlBQU0sTUFBTSxNQUFNLFdBQVcsS0FBSztBQUNsQyxVQUFJLENBQUMsSUFBSSxPQUFRLE9BQU0sSUFBSSxNQUFNLGlFQUFpRTtBQUNsRyxZQUFNLE1BQU0sSUFBSSxXQUFXLElBQUksSUFBSSxDQUFDLElBQUksSUFBSSxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sTUFBTTtBQUN2RSxVQUFJLENBQUMsS0FBSztBQUNSLGFBQUssTUFBTTtBQUNYLGNBQU0sSUFBSSxtQkFBRyxNQUFNLE1BQU0sRUFBRSxPQUFPLFdBQVcsTUFBTSxtQ0FBbUMsQ0FBQztBQUN2RixpQkFBUyxJQUFJLENBQUMsRUFBRztBQUNqQiwyQkFBRyxTQUFTLEVBQUUsU0FBUyxFQUFFLE9BQU8sV0FBVyxTQUFTLElBQUksSUFBSSxDQUFDLE9BQU8sRUFBRSxPQUFPLEVBQUUsSUFBSSxNQUFNLEVBQUUsS0FBSyxFQUFFLEdBQUcsT0FBTyxRQUFRLFVBQVUsQ0FBQyxNQUFPLFNBQVMsRUFBRyxDQUFDO0FBQ25KO0FBQUEsTUFDRjtBQUNBLFlBQU0sSUFBSSxLQUFLLEVBQUUsVUFBVSxJQUFJLElBQUksT0FBTyxlQUFlLElBQUksSUFBSSxLQUFLLFFBQVEsRUFBRSxXQUFXLElBQUksSUFBSSxhQUFhLElBQUksS0FBSyxHQUFHLFNBQVMsRUFBRSxPQUFPLE1BQU0sR0FBRyxNQUFNLENBQUMsYUFBYSxFQUFFLENBQUM7QUFBQSxJQUNoTCxTQUFTLEdBQUc7QUFDVixZQUFNLFNBQVUsRUFBWSxPQUFPO0FBQUEsSUFDckMsVUFBRTtBQUNBLFdBQUssWUFBWSxLQUFLO0FBQUEsSUFDeEI7QUFBQSxFQUNGLEVBQUUsQ0FBQztBQUNMO0FBRUEsSUFBcUIsaUJBQXJCLGNBQTRDLHVCQUFPO0FBQUEsRUFDakQsU0FBZTtBQUNiLFNBQUssb0JBQW9CLEVBQUUsTUFBTSxjQUFjLE1BQU0sY0FBYyxhQUFhLCtEQUErRCxNQUFNLFNBQVMsU0FBUyxRQUFRLENBQUM7QUFBQSxFQUNsTDtBQUNGOyIsCiAgIm5hbWVzIjogWyJhY2NvdW50SWQiLCAiaHR0cHMiXQp9Cg==
