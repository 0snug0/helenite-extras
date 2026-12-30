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
  "Account: Workers Scripts, Edit"
];
var DOMAIN_PERMISSIONS = ["Zone: Zone, Read", "Zone: DNS, Read"];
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2FjY291bnRzLnRzIiwgIi4uL3NyYy9jbG91ZGZsYXJlLXRva2VuLnRzIiwgIi4uL3NyYy9odHRwLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgYWNjb3VudC10eXBlIGVudHJ5IChgaGVsZW5pdGUuYWNjb3VudHMubWFpbmApOiBhIENsb3VkZmxhcmUgQVBJIHRva2VuLCBrZXB0IGluIHRoZSBrZXljaGFpbiBieSBIZWxlbml0ZS4gSXQgbG9hZHMgaW5cbi8vIGV2ZXJ5IHdpbmRvdyB3aGlsZSB0aGUgcGx1Z2luIGlzIG9uIGZvciBhbGwgcHJvamVjdHMuIFJlcXVlc3RzIGNhcnJ5IGB7e3NlY3JldDpUT0tFTn19YCwgd2hpY2ggSGVsZW5pdGUgZmlsbHMgaW4uXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IEFQSSwgRE9NQUlOX1BFUk1JU1NJT05TLCBQRVJNSVNTSU9OUywgcmVxdWVzdFVybCwgVE9LRU5fUEFHRSwgdHlwZSBBcGlSZXF1ZXN0IH0gZnJvbSAnLi9jbG91ZGZsYXJlLXRva2VuJztcbmltcG9ydCB7IGFzayB9IGZyb20gJy4vaHR0cCc7XG5cbmludGVyZmFjZSBTdG9yZWQgeyBjb25maWc/OiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB9XG5pbnRlcmZhY2UgQ2FsbHMgeyBmZXRjaChyOiB7IHVybDogc3RyaW5nOyBtZXRob2Q6IHN0cmluZzsgaGVhZGVyczogUmVjb3JkPHN0cmluZywgc3RyaW5nPjsgYm9keT86IHN0cmluZyB9KTogUHJvbWlzZTx7IHN0YXR1czogbnVtYmVyOyB0ZXh0OiBzdHJpbmc7IGhlYWRlcnM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gfT4gfVxuXG5jb25zdCBhY2NvdW50SWQgPSAoYTogU3RvcmVkKSA9PiBTdHJpbmcoYS5jb25maWc/LmFjY291bnRJZCA/PyAnJyk7XG5cbi8qKiBUaGUgYWNjb3VudHMgYSB0b2tlbiBjYW4gc2VlLiBUaHJvd3Mgd2hlbiBDbG91ZGZsYXJlIHJlZnVzZXMgdGhlIHRva2VuLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGFjY291bnRzT2YodG9rZW46IHN0cmluZywgcmVxdWVzdCA9IGFzayk6IFByb21pc2U8eyBpZDogc3RyaW5nOyBuYW1lOiBzdHJpbmcgfVtdPiB7XG4gIGNvbnN0IHJlcyA9IGF3YWl0IHJlcXVlc3QoYCR7QVBJfS9hY2NvdW50c2AsIHsgYXV0aG9yaXphdGlvbjogYEJlYXJlciAke3Rva2VufWAgfSk7XG4gIGxldCBzYWlkOiBhbnkgPSBudWxsO1xuICB0cnkge1xuICAgIHNhaWQgPSBKU09OLnBhcnNlKHJlcy50ZXh0KTtcbiAgfSBjYXRjaCB7fVxuICBpZiAocmVzLnN0YXR1cyAhPT0gMjAwIHx8ICFzYWlkPy5zdWNjZXNzKSB0aHJvdyBuZXcgRXJyb3Ioc2FpZD8uZXJyb3JzPy5bMF0/Lm1lc3NhZ2UgPyBgQ2xvdWRmbGFyZSByZWZ1c2VkIHRoZSB0b2tlbjogJHtzYWlkLmVycm9yc1swXS5tZXNzYWdlfWAgOiBgQ2xvdWRmbGFyZSBhbnN3ZXJlZCAke3Jlcy5zdGF0dXN9LiBUcnkgYWdhaW4gaW4gYSBtaW51dGUuYCk7XG4gIHJldHVybiAoc2FpZC5yZXN1bHQgPz8gW10pLm1hcCgoYTogYW55KSA9PiAoeyBpZDogU3RyaW5nKGEuaWQpLCBuYW1lOiBTdHJpbmcoYS5uYW1lKSB9KSk7XG59XG5cbmV4cG9ydCBjb25zdCBtZXRob2RzID0ge1xuICAvKiogV2hpY2ggQ2xvdWRmbGFyZSBhY2NvdW50IHRoZSB0b2tlbiBpcyBmb3IuICovXG4gIGFzeW5jIGFjY291bnQoYTogU3RvcmVkKSB7XG4gICAgcmV0dXJuIHsgaWQ6IGFjY291bnRJZChhKSwgbmFtZTogU3RyaW5nKGEuY29uZmlnPy5hY2NvdW50TmFtZSA/PyAnJykgfTtcbiAgfSxcbiAgYXN5bmMgcmVxdWVzdChhOiBTdG9yZWQsIGN0eDogQ2FsbHMsIHI6IEFwaVJlcXVlc3QpIHtcbiAgICBjb25zdCByZXMgPSBhd2FpdCBjdHguZmV0Y2goe1xuICAgICAgdXJsOiByZXF1ZXN0VXJsKHIsIGFjY291bnRJZChhKSksXG4gICAgICBtZXRob2Q6IHIubWV0aG9kLFxuICAgICAgaGVhZGVyczogeyBhdXRob3JpemF0aW9uOiAnQmVhcmVyIHt7c2VjcmV0OlRPS0VOfX0nLCAuLi4oci5ib2R5ID09PSB1bmRlZmluZWQgPyB7fSA6IHsgJ2NvbnRlbnQtdHlwZSc6ICdhcHBsaWNhdGlvbi9qc29uJyB9KSB9LFxuICAgICAgLi4uKHIuYm9keSA9PT0gdW5kZWZpbmVkID8ge30gOiB7IGJvZHk6IEpTT04uc3RyaW5naWZ5KHIuYm9keSkgfSksXG4gICAgfSk7XG4gICAgcmV0dXJuIHsgc3RhdHVzOiByZXMuc3RhdHVzLCB0ZXh0OiByZXMudGV4dCwgcmV0cnlBZnRlcjogTnVtYmVyKHJlcy5oZWFkZXJzWydyZXRyeS1hZnRlciddKSB8fCAwIH07XG4gIH0sXG59O1xuXG5mdW5jdGlvbiBjb25uZWN0KGVsOiBIVE1MRWxlbWVudCwgY3R4OiB7IGFjY291bnRJZD86IHN0cmluZzsgc2F2ZShvOiBvYmplY3QpOiBQcm9taXNlPHVua25vd24+IH0pOiB2b2lkIHtcbiAgY29uc3QgbGlzdCA9ICh0aXRsZTogc3RyaW5nLCBpdGVtczogc3RyaW5nW10pID0+IHtcbiAgICBlbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogdGl0bGUgfSk7XG4gICAgY29uc3QgdWwgPSBlbC5jcmVhdGVFbCgndWwnKTtcbiAgICBmb3IgKGNvbnN0IHRleHQgb2YgaXRlbXMpIHVsLmNyZWF0ZUVsKCdsaScsIHsgdGV4dCB9KTtcbiAgfTtcbiAgbGlzdCgnTWFrZSBhbiBBUEkgdG9rZW4gaW4gQ2xvdWRmbGFyZSB3aXRoIHRoZXNlIHBlcm1pc3Npb25zLCBmb3IgdGhlIG9uZSBhY2NvdW50IHlvdSB1c2U6JywgUEVSTUlTU0lPTlMpO1xuICBsaXN0KCdGb3IgeW91ciBvd24gZG9tYWluLCBhbHNvOicsIERPTUFJTl9QRVJNSVNTSU9OUyk7XG4gIHVpLmJ1dHRvbihlbC5jcmVhdGVFbCgncCcpLCB7IHRleHQ6ICdPcGVuIENsb3VkZmxhcmVcdTIwMTlzIHRva2VuIHBhZ2UnLCBpY29uOiAnYXJyb3ctdXAtcmlnaHQnLCBvbkNsaWNrOiAoKSA9PiB2b2lkIHdpbmRvdy5vcGVuKFRPS0VOX1BBR0UpIH0pO1xuICBjb25zdCB0b2tlbiA9IHVpLmZpZWxkKGVsLCB7IGxhYmVsOiAnVG9rZW4nLCBoaW50OiAnS2VwdCBpbiB5b3VyIGtleWNoYWluLiBObyBwcm9qZWN0IG9yIGFnZW50IGNhbiByZWFkIGl0LicsIGZpbGw6IHRydWUgfSk7XG4gIGNvbnN0IGlucHV0ID0gdWkudGV4dElucHV0KHRva2VuLmNvbnRyb2wsIHsgc2VjcmV0OiB0cnVlLCBvbklucHV0OiAoKSA9PiB0b2tlbi5zZXRFcnJvcihudWxsKSB9KTtcbiAgY29uc3QgcGljayA9IGVsLmNyZWF0ZURpdigpO1xuICBsZXQgY2hvc2VuID0gJyc7XG4gIGNvbnN0IHNhdmUgPSB1aS5idXR0b24oZWwsIHsgdGV4dDogY3R4LmFjY291bnRJZCA/ICdTYXZlJyA6ICdDb25uZWN0JywgdmFyaWFudDogJ3ByaW1hcnknLCBvbkNsaWNrOiBhc3luYyAoKSA9PiB7XG4gICAgY29uc3QgdmFsdWUgPSBpbnB1dC52YWx1ZS50cmltKCk7XG4gICAgaWYgKCF2YWx1ZSkgcmV0dXJuIHRva2VuLnNldEVycm9yKCdQYXN0ZSB0aGUgdG9rZW4uJyk7XG4gICAgc2F2ZS5zZXREaXNhYmxlZCh0cnVlKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgYWxsID0gYXdhaXQgYWNjb3VudHNPZih2YWx1ZSk7XG4gICAgICBpZiAoIWFsbC5sZW5ndGgpIHRocm93IG5ldyBFcnJvcignVGhpcyB0b2tlbiByZWFjaGVzIG5vIGFjY291bnQuIE1ha2UgaXQgZm9yIHRoZSBhY2NvdW50IHlvdSB1c2UuJyk7XG4gICAgICBjb25zdCBvbmUgPSBhbGwubGVuZ3RoID09PSAxID8gYWxsWzBdIDogYWxsLmZpbmQoKGEpID0+IGEuaWQgPT09IGNob3Nlbik7XG4gICAgICBpZiAoIW9uZSkge1xuICAgICAgICBwaWNrLmVtcHR5KCk7XG4gICAgICAgIGNvbnN0IGYgPSB1aS5maWVsZChwaWNrLCB7IGxhYmVsOiAnQWNjb3VudCcsIGhpbnQ6ICdUaGUgdG9rZW4gcmVhY2hlcyBtb3JlIHRoYW4gb25lLicgfSk7XG4gICAgICAgIGNob3NlbiA9IGFsbFswXSEuaWQ7XG4gICAgICAgIHVpLmRyb3Bkb3duKGYuY29udHJvbCwgeyBsYWJlbDogJ0FjY291bnQnLCBvcHRpb25zOiBhbGwubWFwKChhKSA9PiAoeyB2YWx1ZTogYS5pZCwgdGV4dDogYS5uYW1lIH0pKSwgdmFsdWU6IGNob3Nlbiwgb25DaGFuZ2U6ICh2KSA9PiAoY2hvc2VuID0gdikgfSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGF3YWl0IGN0eC5zYXZlKHsgaWRlbnRpdHk6IG9uZS5pZCwgbGFiZWw6IGBDbG91ZGZsYXJlICgke29uZS5uYW1lfSlgLCBjb25maWc6IHsgYWNjb3VudElkOiBvbmUuaWQsIGFjY291bnROYW1lOiBvbmUubmFtZSB9LCBzZWNyZXRzOiB7IFRPS0VOOiB2YWx1ZSB9LCBoZWxkOiBbJ2FwcHMubWFuYWdlJ10gfSk7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgdG9rZW4uc2V0RXJyb3IoKGUgYXMgRXJyb3IpLm1lc3NhZ2UpO1xuICAgIH0gZmluYWxseSB7XG4gICAgICBzYXZlLnNldERpc2FibGVkKGZhbHNlKTtcbiAgICB9XG4gIH0gfSk7XG59XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIERlcGxveUFjY291bnRzIGV4dGVuZHMgUGx1Z2luIHtcbiAgb25sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0ZXJBY2NvdW50VHlwZSh7IHR5cGU6ICdjbG91ZGZsYXJlJywgbmFtZTogJ0Nsb3VkZmxhcmUnLCBkZXNjcmlwdGlvbjogJ0EgdG9rZW4gZm9yIERlcGxveTogd2hvIGNhbiBvcGVuIHlvdXIgYXBwcywgYW5kIHRoZWlyIG5vdGVzJywgaWNvbjogJ2Nsb3VkJywgY29ubmVjdCwgbWV0aG9kcyB9KTtcbiAgfVxufVxuIiwgIi8vIFdoYXQgdGhlIHN0b3JlZCBDbG91ZGZsYXJlIHRva2VuIGlzIHVzZWQgZm9yLiBhY2NvdW50cy50cyBvZmZlcnMgaXQgdG8gdGhlIHBsdWdpbiBhcyBhbiBhY2NvdW50IHR5cGU7IHJlcXVlc3RzIG5hbWUgYW5cbi8vIGFjY291bnQncyB0aGluZ3Mgd2l0aG91dCBpdHMgaWQsIGFuZCBvbmx5IHRoZSBvbmVzIGxpc3RlZCBoZXJlIGdvIG91dC5cblxuLyoqIGA8cGx1Z2luIGlkPjo8dHlwZT5gLCBhcyBIZWxlbml0ZSBuYW1lcyBpdC4gKi9cbmV4cG9ydCBjb25zdCBDTE9VREZMQVJFX0FDQ09VTlQgPSAnZGVwbG95OmNsb3VkZmxhcmUnO1xuZXhwb3J0IGNvbnN0IEFQSSA9ICdodHRwczovL2FwaS5jbG91ZGZsYXJlLmNvbS9jbGllbnQvdjQnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEFwaVJlcXVlc3Qge1xuICBtZXRob2Q6ICdHRVQnIHwgJ1BPU1QnIHwgJ1BVVCcgfCAnREVMRVRFJztcbiAgLyoqIGAvYWNjZXNzL2FwcHNgIGZvciB0aGUgYWNjb3VudCdzIG93biwgb3IgYC96b25lc1x1MjAyNmAuICovXG4gIHBhdGg6IHN0cmluZztcbiAgcXVlcnk/OiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+O1xuICBib2R5PzogdW5rbm93bjtcbn1cblxuY29uc3QgSUQgPSAnWzAtOWEtZi1dezMyLDM2fSc7XG5jb25zdCBBTExPV0VEOiBSZWNvcmQ8QXBpUmVxdWVzdFsnbWV0aG9kJ10sIFJlZ0V4cD4gPSB7XG4gIEdFVDogbmV3IFJlZ0V4cChgXi8oYWNjZXNzLyhvcmdhbml6YXRpb25zfGlkZW50aXR5X3Byb3ZpZGVyc3xhcHBzKC8ke0lEfSk/KXxkMS9kYXRhYmFzZSgvJHtJRH0pP3x3b3JrZXJzLyhzdWJkb21haW58ZG9tYWluc3xzY3JpcHRzL1thLXowLTktXSsvc2V0dGluZ3MpfHpvbmVzKC8ke0lEfS9kbnNfcmVjb3Jkcyk/KSRgKSxcbiAgUE9TVDogbmV3IFJlZ0V4cChgXi8oYWNjZXNzLyhpZGVudGl0eV9wcm92aWRlcnN8YXBwcyl8ZDEvZGF0YWJhc2UoLyR7SUR9L3F1ZXJ5KT8pJGApLFxuICBQVVQ6IG5ldyBSZWdFeHAoYF4vYWNjZXNzL2FwcHMvJHtJRH0vcG9saWNpZXMvJHtJRH0kYCksXG4gIERFTEVURTogbmV3IFJlZ0V4cChgXi8oYWNjZXNzLyhpZGVudGl0eV9wcm92aWRlcnN8YXBwcykvJHtJRH18ZDEvZGF0YWJhc2UvJHtJRH18d29ya2Vycy9kb21haW5zL1swLTlhLXpBLVotXSspJGApLFxufTtcblxuZXhwb3J0IGZ1bmN0aW9uIHJlcXVlc3RVcmwocjogQXBpUmVxdWVzdCwgYWNjb3VudElkOiBzdHJpbmcpOiBzdHJpbmcge1xuICBpZiAoIUFMTE9XRURbci5tZXRob2RdPy50ZXN0KHIucGF0aCkpIHRocm93IG5ldyBFcnJvcihgRGVwbG95IGRvZXMgbm90IGFzayBDbG91ZGZsYXJlIGZvciAke3IubWV0aG9kfSAke3IucGF0aH0uYCk7XG4gIGlmICghL15bMC05YS1mXXszMn0kLy50ZXN0KGFjY291bnRJZCkpIHRocm93IG5ldyBFcnJvcignVGhpcyBDbG91ZGZsYXJlIGFjY291bnQgaGFzIG5vIHZhbGlkIGFjY291bnQgaWQuIENvbm5lY3QgaXQgYWdhaW4uJyk7XG4gIGNvbnN0IHF1ZXJ5ID0gbmV3IFVSTFNlYXJjaFBhcmFtcyhyLnF1ZXJ5ID8/IHt9KS50b1N0cmluZygpO1xuICByZXR1cm4gYCR7QVBJfSR7ci5wYXRoLnN0YXJ0c1dpdGgoJy96b25lcycpID8gJycgOiBgL2FjY291bnRzLyR7YWNjb3VudElkfWB9JHtyLnBhdGh9JHtxdWVyeSA/IGA/JHtxdWVyeX1gIDogJyd9YDtcbn1cblxuLyoqIFRoZSBwZXJtaXNzaW9ucyB0aGUgdG9rZW4gbmVlZHMsIGFzIENsb3VkZmxhcmUncyB0b2tlbiBwYWdlIG5hbWVzIHRoZW0uICovXG5leHBvcnQgY29uc3QgUEVSTUlTU0lPTlMgPSBbXG4gICdBY2NvdW50OiBBY2Nlc3M6IEFwcHMgYW5kIFBvbGljaWVzLCBFZGl0JyxcbiAgJ0FjY291bnQ6IEFjY2VzczogT3JnYW5pemF0aW9ucywgSWRlbnRpdHkgUHJvdmlkZXJzLCBhbmQgR3JvdXBzLCBFZGl0JyxcbiAgJ0FjY291bnQ6IEQxLCBFZGl0JyxcbiAgJ0FjY291bnQ6IFdvcmtlcnMgU2NyaXB0cywgRWRpdCcsXG5dO1xuZXhwb3J0IGNvbnN0IERPTUFJTl9QRVJNSVNTSU9OUyA9IFsnWm9uZTogWm9uZSwgUmVhZCcsICdab25lOiBETlMsIFJlYWQnXTtcbi8qKiBDbG91ZGZsYXJlJ3Mgb3duIGxpbmsgdG8gdGhlIHRva2VuIHBhZ2Ugb2YgdGhlIGFjY291bnQgdGhhdCBpcyBvcGVuIHRoZXJlLiAqL1xuZXhwb3J0IGNvbnN0IFRPS0VOX1BBR0UgPSAnaHR0cHM6Ly9kYXNoLmNsb3VkZmxhcmUuY29tLz90bz0vOmFjY291bnQvYXBpLXRva2Vucyc7XG4iLCAiLy8gT25lIHJlcXVlc3QgYXMgYW55b25lIG9uIHRoZSBpbnRlcm5ldCB3b3VsZCBtYWtlIGl0OiBubyBzaWduLWluLCBubyBjb29raWVzLCBhbmQgYSByZWRpcmVjdCBpcyBhbiBhbnN3ZXIsIG5vdCBmb2xsb3dlZC5cbi8vIFRoZSB3aW5kb3cncyBvd24gYGZldGNoYCBjYW5ub3QgcmVhZCB3aGF0IGFub3RoZXIgc2l0ZSBhbnN3ZXJzLCBzbyB0aGlzIGdvZXMgdGhyb3VnaCBOb2RlLlxuaW1wb3J0IGh0dHAgZnJvbSAnbm9kZTpodHRwJztcbmltcG9ydCBodHRwcyBmcm9tICdub2RlOmh0dHBzJztcblxuZXhwb3J0IGludGVyZmFjZSBBbnN3ZXIge1xuICBzdGF0dXM6IG51bWJlcjtcbiAgbG9jYXRpb246IHN0cmluZyB8IG51bGw7XG4gIHRleHQ6IHN0cmluZztcbn1cbmV4cG9ydCB0eXBlIEFzayA9ICh1cmw6IHN0cmluZywgaGVhZGVycz86IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pID0+IFByb21pc2U8QW5zd2VyPjtcblxuZXhwb3J0IGNvbnN0IGFzazogQXNrID0gKHVybCwgaGVhZGVycyA9IHt9KSA9PlxuICBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgY29uc3QgcmVxID0gaHR0cHMuZ2V0KHVybCwgeyBoZWFkZXJzOiB7ICd1c2VyLWFnZW50JzogJ0hlbGVuaXRlLURlcGxveS8wLjEnLCAuLi5oZWFkZXJzIH0sIHRpbWVvdXQ6IDIwXzAwMCB9LCAocmVzKSA9PiB7XG4gICAgICBjb25zdCBwYXJ0czogQnVmZmVyW10gPSBbXTtcbiAgICAgIHJlcy5vbignZGF0YScsIChwOiBCdWZmZXIpID0+IHBhcnRzLnB1c2gocCkpO1xuICAgICAgcmVzLm9uKCdlcnJvcicsIHJlamVjdCk7XG4gICAgICByZXMub24oJ2VuZCcsICgpID0+IHJlc29sdmUoeyBzdGF0dXM6IHJlcy5zdGF0dXNDb2RlID8/IDAsIGxvY2F0aW9uOiByZXMuaGVhZGVycy5sb2NhdGlvbiA/PyBudWxsLCB0ZXh0OiBCdWZmZXIuY29uY2F0KHBhcnRzKS50b1N0cmluZygndXRmOCcpIH0pKTtcbiAgICB9KTtcbiAgICByZXEub24oJ3RpbWVvdXQnLCAoKSA9PiByZXEuZGVzdHJveShuZXcgRXJyb3IoJ05vIGFuc3dlciBpbiAyMCBzZWNvbmRzLicpKSk7XG4gICAgcmVxLm9uKCdlcnJvcicsIHJlamVjdCk7XG4gIH0pO1xuXG4vKiogU2VuZHMgYSBmaWxlIHRvIGFuIHVwbG9hZCBhZGRyZXNzIGEgcHJvdmlkZXIgZ2F2ZSwgd2hpY2ggY2FycmllcyBpdHMgb3duIHBlcm1pc3Npb24uICovXG5leHBvcnQgZnVuY3Rpb24gdXBsb2FkKHVybDogc3RyaW5nLCBieXRlczogQnVmZmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHRvID0gbmV3IFVSTCh1cmwpO1xuICAvLyBQbGFpbiBodHRwIG9ubHkgb24gdGhpcyBjb21wdXRlciwgd2hlcmUgdGhlIHRlc3RzIHN0YW5kIGluIGZvciB0aGUgcHJvdmlkZXIuXG4gIGNvbnN0IHNlbmQgPSB0by5wcm90b2NvbCA9PT0gJ2h0dHA6JyAmJiB0by5ob3N0bmFtZSA9PT0gJzEyNy4wLjAuMScgPyBodHRwLnJlcXVlc3QgOiBodHRwcy5yZXF1ZXN0O1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGNvbnN0IHJlcSA9IHNlbmQodG8sIHsgbWV0aG9kOiAnUFVUJywgaGVhZGVyczogeyAnY29udGVudC1sZW5ndGgnOiBieXRlcy5sZW5ndGgsICdjb250ZW50LXR5cGUnOiAnYXBwbGljYXRpb24vemlwJyB9LCB0aW1lb3V0OiAxMjBfMDAwIH0sIChyZXMpID0+IHtcbiAgICAgIHJlcy5yZXN1bWUoKTtcbiAgICAgIHJlcy5vbignZXJyb3InLCByZWplY3QpO1xuICAgICAgcmVzLm9uKCdlbmQnLCAoKSA9PiAocmVzLnN0YXR1c0NvZGUhIDwgMzAwID8gcmVzb2x2ZSgpIDogcmVqZWN0KG5ldyBFcnJvcihgVGhlIHVwbG9hZCB3YXMgcmVmdXNlZCAoJHtyZXMuc3RhdHVzQ29kZX0pLmApKSkpO1xuICAgIH0pO1xuICAgIHJlcS5vbigndGltZW91dCcsICgpID0+IHJlcS5kZXN0cm95KG5ldyBFcnJvcignVGhlIHVwbG9hZCBnb3Qgbm8gYW5zd2VyIGluIHR3byBtaW51dGVzLicpKSk7XG4gICAgcmVxLm9uKCdlcnJvcicsIHJlamVjdCk7XG4gICAgcmVxLmVuZChieXRlcyk7XG4gIH0pO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFFQSxzQkFBdUI7QUFDdkIsc0JBQW1COzs7QUNFWixJQUFNLE1BQU07QUFVbkIsSUFBTSxLQUFLO0FBQ1gsSUFBTSxVQUFnRDtBQUFBLEVBQ3BELEtBQUssSUFBSSxPQUFPLHFEQUFxRCxFQUFFLG9CQUFvQixFQUFFLHFFQUFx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QUFNLE1BQU0sU0FBUyxJQUFJLEVBQUUsQ0FBQztBQUMvRixRQUFNLE9BQU8sR0FBRyxVQUFVO0FBQzFCLE1BQUksU0FBUztBQUNiLFFBQU0sT0FBTyxtQkFBRyxPQUFPLElBQUksRUFBRSxNQUFNLElBQUksWUFBWSxTQUFTLFdBQVcsU0FBUyxXQUFXLFNBQVMsWUFBWTtBQUM5RyxVQUFNLFFBQVEsTUFBTSxNQUFNLEtBQUs7QUFDL0IsUUFBSSxDQUFDLE1BQU8sUUFBTyxNQUFNLFNBQVMsa0JBQWtCO0FBQ3BELFNBQUssWUFBWSxJQUFJO0FBQ3JCLFFBQUk7QUFDRixZQUFNLE1BQU0sTUFBTSxXQUFXLEtBQUs7QUFDbEMsVUFBSSxDQUFDLElBQUksT0FBUSxPQUFNLElBQUksTUFBTSxpRUFBaUU7QUFDbEcsWUFBTSxNQUFNLElBQUksV0FBVyxJQUFJLElBQUksQ0FBQyxJQUFJLElBQUksS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLE1BQU07QUFDdkUsVUFBSSxDQUFDLEtBQUs7QUFDUixhQUFLLE1BQU07QUFDWCxjQUFNLElBQUksbUJBQUcsTUFBTSxNQUFNLEVBQUUsT0FBTyxXQUFXLE1BQU0sbUNBQW1DLENBQUM7QUFDdkYsaUJBQVMsSUFBSSxDQUFDLEVBQUc7QUFDakIsMkJBQUcsU0FBUyxFQUFFLFNBQVMsRUFBRSxPQUFPLFdBQVcsU0FBUyxJQUFJLElBQUksQ0FBQyxPQUFPLEVBQUUsT0FBTyxFQUFFLElBQUksTUFBTSxFQUFFLEtBQUssRUFBRSxHQUFHLE9BQU8sUUFBUSxVQUFVLENBQUMsTUFBTyxTQUFTLEVBQUcsQ0FBQztBQUNuSjtBQUFBLE1BQ0Y7QUFDQSxZQUFNLElBQUksS0FBSyxFQUFFLFVBQVUsSUFBSSxJQUFJLE9BQU8sZUFBZSxJQUFJLElBQUksS0FBSyxRQUFRLEVBQUUsV0FBVyxJQUFJLElBQUksYUFBYSxJQUFJLEtBQUssR0FBRyxTQUFTLEVBQUUsT0FBTyxNQUFNLEdBQUcsTUFBTSxDQUFDLGFBQWEsRUFBRSxDQUFDO0FBQUEsSUFDaEwsU0FBUyxHQUFHO0FBQ1YsWUFBTSxTQUFVLEVBQVksT0FBTztBQUFBLElBQ3JDLFVBQUU7QUFDQSxXQUFLLFlBQVksS0FBSztBQUFBLElBQ3hCO0FBQUEsRUFDRixFQUFFLENBQUM7QUFDTDtBQUVBLElBQXFCLGlCQUFyQixjQUE0Qyx1QkFBTztBQUFBLEVBQ2pELFNBQWU7QUFDYixTQUFLLG9CQUFvQixFQUFFLE1BQU0sY0FBYyxNQUFNLGNBQWMsYUFBYSwrREFBK0QsTUFBTSxTQUFTLFNBQVMsUUFBUSxDQUFDO0FBQUEsRUFDbEw7QUFDRjsiLAogICJuYW1lcyI6IFsiYWNjb3VudElkIiwgImh0dHBzIl0KfQo=
