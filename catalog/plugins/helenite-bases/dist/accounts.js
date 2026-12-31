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
  default: () => BasesAccounts,
  methods: () => methods
});
module.exports = __toCommonJS(accounts_exports);
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/check-token.ts
var import_node_https = __toESM(require("https"), 1);

// src/token.ts
var API = "https://api.cloudflare.com/client/v4";
var DATABASE = "helenite-bases";
var LIST = `/d1/database?name=${DATABASE}`;
var QUERY = /^\/d1\/database\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/query$/;
function requestUrl(r, accountId2) {
  const allowed = r.method === "GET" ? r.path === LIST : r.method === "POST" && (r.path === "/d1/database" || QUERY.test(r.path));
  if (!allowed) throw new Error(`Bases does not ask Cloudflare for ${r.method} ${r.path}.`);
  if (!/^[0-9a-f]{32}$/.test(accountId2)) throw new Error("This Cloudflare account has no valid account id. Connect it again.");
  return `${API}/accounts/${accountId2}${r.path}`;
}
var PERMISSION = "Account: D1, Edit";
var TOKEN_PAGE = "https://dash.cloudflare.com/?to=/:account/api-tokens";

// src/check-token.ts
var ask = (url, headers) => new Promise((resolve, reject) => {
  const failed = () => reject(new Error("Cloudflare did not answer. Check your connection and try again."));
  const req = import_node_https.default.get(url, { headers: { "user-agent": "Helenite-Bases/0.1", ...headers }, timeout: 2e4 }, (res) => {
    const parts = [];
    res.on("data", (p) => parts.push(p));
    res.on("error", failed);
    res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString("utf8") }));
  });
  req.on("timeout", () => req.destroy(new Error("timeout")));
  req.on("error", failed);
});
async function accountsOf(token, request = ask) {
  if (!/^[\x21-\x7e]+$/.test(token)) throw new Error("That is not a token: it has spaces or other characters in it.");
  const res = await request(`${API}/accounts`, { authorization: `Bearer ${token}` });
  let said = null;
  try {
    said = JSON.parse(res.text);
  } catch {
  }
  if (res.status !== 200 || !said?.success) {
    throw new Error(said?.errors?.[0]?.message ? `Cloudflare refused the token: ${said.errors[0].message}` : `Cloudflare answered ${res.status}. Try again in a minute.`);
  }
  return (said.result ?? []).map((a) => ({ id: String(a.id), name: String(a.name) }));
}

// src/accounts.ts
var accountId = (a) => String(a.config?.accountId ?? "");
var methods = {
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
    return { status: res.status, text: res.text };
  }
};
function connect(el, ctx) {
  el.createEl("p", { text: "Your online rows are kept in your own Cloudflare account. Make an API token there with this one permission:" });
  el.createEl("ul").createEl("li", { text: PERMISSION });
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
      await ctx.save({ identity: one.id, label: `Cloudflare (${one.name})`, config: { accountId: one.id, accountName: one.name }, secrets: { TOKEN: value }, held: ["rows.manage"] });
    } catch (e) {
      token.setError(e.message);
    } finally {
      save.setDisabled(false);
    }
  } });
}
var BasesAccounts = class extends import_obsidian.Plugin {
  onload() {
    this.registerAccountType({ type: "cloudflare", name: "Cloudflare (Bases)", description: "A token for the rows of your online bases", icon: "table-2", connect, methods });
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  methods
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2FjY291bnRzLnRzIiwgIi4uL3NyYy9jaGVjay10b2tlbi50cyIsICIuLi9zcmMvdG9rZW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFRoZSBhY2NvdW50LXR5cGUgZW50cnkgKGBoZWxlbml0ZS5hY2NvdW50cy5tYWluYCk6IGEgQ2xvdWRmbGFyZSBBUEkgdG9rZW4gdGhhdCBtYXkgdXNlIEQxLCBrZXB0IGluIHRoZSBrZXljaGFpbiBieVxuLy8gSGVsZW5pdGUuIEl0IGxvYWRzIGluIGV2ZXJ5IHdpbmRvdyB3aGlsZSB0aGUgcGx1Z2luIGlzIG9uIGZvciBhbGwgcHJvamVjdHMuIFJlcXVlc3RzIGNhcnJ5IGB7e3NlY3JldDpUT0tFTn19YCwgd2hpY2hcbi8vIEhlbGVuaXRlIGZpbGxzIGluLCBzbyB0aGUgdG9rZW4gbmV2ZXIgcmVhY2hlcyBhIHZpZXcuXG5pbXBvcnQgeyBQbHVnaW4gfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IGFjY291bnRzT2YgfSBmcm9tICcuL2NoZWNrLXRva2VuJztcbmltcG9ydCB7IFBFUk1JU1NJT04sIHJlcXVlc3RVcmwsIFRPS0VOX1BBR0UsIHR5cGUgQXBpUmVxdWVzdCB9IGZyb20gJy4vdG9rZW4nO1xuXG5pbnRlcmZhY2UgU3RvcmVkIHsgY29uZmlnPzogUmVjb3JkPHN0cmluZywgdW5rbm93bj4gfVxuaW50ZXJmYWNlIENhbGxzIHsgZmV0Y2gocjogeyB1cmw6IHN0cmluZzsgbWV0aG9kOiBzdHJpbmc7IGhlYWRlcnM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz47IGJvZHk/OiBzdHJpbmcgfSk6IFByb21pc2U8eyBzdGF0dXM6IG51bWJlcjsgdGV4dDogc3RyaW5nIH0+IH1cblxuY29uc3QgYWNjb3VudElkID0gKGE6IFN0b3JlZCkgPT4gU3RyaW5nKGEuY29uZmlnPy5hY2NvdW50SWQgPz8gJycpO1xuXG5leHBvcnQgY29uc3QgbWV0aG9kcyA9IHtcbiAgYXN5bmMgYWNjb3VudChhOiBTdG9yZWQpIHtcbiAgICByZXR1cm4geyBpZDogYWNjb3VudElkKGEpLCBuYW1lOiBTdHJpbmcoYS5jb25maWc/LmFjY291bnROYW1lID8/ICcnKSB9O1xuICB9LFxuICBhc3luYyByZXF1ZXN0KGE6IFN0b3JlZCwgY3R4OiBDYWxscywgcjogQXBpUmVxdWVzdCkge1xuICAgIGNvbnN0IHJlcyA9IGF3YWl0IGN0eC5mZXRjaCh7XG4gICAgICB1cmw6IHJlcXVlc3RVcmwociwgYWNjb3VudElkKGEpKSxcbiAgICAgIG1ldGhvZDogci5tZXRob2QsXG4gICAgICBoZWFkZXJzOiB7IGF1dGhvcml6YXRpb246ICdCZWFyZXIge3tzZWNyZXQ6VE9LRU59fScsIC4uLihyLmJvZHkgPT09IHVuZGVmaW5lZCA/IHt9IDogeyAnY29udGVudC10eXBlJzogJ2FwcGxpY2F0aW9uL2pzb24nIH0pIH0sXG4gICAgICAuLi4oci5ib2R5ID09PSB1bmRlZmluZWQgPyB7fSA6IHsgYm9keTogSlNPTi5zdHJpbmdpZnkoci5ib2R5KSB9KSxcbiAgICB9KTtcbiAgICByZXR1cm4geyBzdGF0dXM6IHJlcy5zdGF0dXMsIHRleHQ6IHJlcy50ZXh0IH07XG4gIH0sXG59O1xuXG5mdW5jdGlvbiBjb25uZWN0KGVsOiBIVE1MRWxlbWVudCwgY3R4OiB7IGFjY291bnRJZD86IHN0cmluZzsgc2F2ZShvOiBvYmplY3QpOiBQcm9taXNlPHVua25vd24+IH0pOiB2b2lkIHtcbiAgZWwuY3JlYXRlRWwoJ3AnLCB7IHRleHQ6ICdZb3VyIG9ubGluZSByb3dzIGFyZSBrZXB0IGluIHlvdXIgb3duIENsb3VkZmxhcmUgYWNjb3VudC4gTWFrZSBhbiBBUEkgdG9rZW4gdGhlcmUgd2l0aCB0aGlzIG9uZSBwZXJtaXNzaW9uOicgfSk7XG4gIGVsLmNyZWF0ZUVsKCd1bCcpLmNyZWF0ZUVsKCdsaScsIHsgdGV4dDogUEVSTUlTU0lPTiB9KTtcbiAgdWkuYnV0dG9uKGVsLmNyZWF0ZUVsKCdwJyksIHsgdGV4dDogJ09wZW4gQ2xvdWRmbGFyZVx1MjAxOXMgdG9rZW4gcGFnZScsIGljb246ICdhcnJvdy11cC1yaWdodCcsIG9uQ2xpY2s6ICgpID0+IHZvaWQgd2luZG93Lm9wZW4oVE9LRU5fUEFHRSkgfSk7XG4gIGNvbnN0IHRva2VuID0gdWkuZmllbGQoZWwsIHsgbGFiZWw6ICdUb2tlbicsIGhpbnQ6ICdLZXB0IGluIHlvdXIga2V5Y2hhaW4uIE5vIHByb2plY3Qgb3IgYWdlbnQgY2FuIHJlYWQgaXQuJywgZmlsbDogdHJ1ZSB9KTtcbiAgY29uc3QgaW5wdXQgPSB1aS50ZXh0SW5wdXQodG9rZW4uY29udHJvbCwgeyBzZWNyZXQ6IHRydWUsIG9uSW5wdXQ6ICgpID0+IHRva2VuLnNldEVycm9yKG51bGwpIH0pO1xuICBjb25zdCBwaWNrID0gZWwuY3JlYXRlRGl2KCk7XG4gIGxldCBjaG9zZW4gPSAnJztcbiAgY29uc3Qgc2F2ZSA9IHVpLmJ1dHRvbihlbCwgeyB0ZXh0OiBjdHguYWNjb3VudElkID8gJ1NhdmUnIDogJ0Nvbm5lY3QnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jICgpID0+IHtcbiAgICBjb25zdCB2YWx1ZSA9IGlucHV0LnZhbHVlLnRyaW0oKTtcbiAgICBpZiAoIXZhbHVlKSByZXR1cm4gdG9rZW4uc2V0RXJyb3IoJ1Bhc3RlIHRoZSB0b2tlbi4nKTtcbiAgICBzYXZlLnNldERpc2FibGVkKHRydWUpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBhbGwgPSBhd2FpdCBhY2NvdW50c09mKHZhbHVlKTtcbiAgICAgIGlmICghYWxsLmxlbmd0aCkgdGhyb3cgbmV3IEVycm9yKCdUaGlzIHRva2VuIHJlYWNoZXMgbm8gYWNjb3VudC4gTWFrZSBpdCBmb3IgdGhlIGFjY291bnQgeW91IHVzZS4nKTtcbiAgICAgIGNvbnN0IG9uZSA9IGFsbC5sZW5ndGggPT09IDEgPyBhbGxbMF0gOiBhbGwuZmluZCgoYSkgPT4gYS5pZCA9PT0gY2hvc2VuKTtcbiAgICAgIGlmICghb25lKSB7XG4gICAgICAgIHBpY2suZW1wdHkoKTtcbiAgICAgICAgY29uc3QgZiA9IHVpLmZpZWxkKHBpY2ssIHsgbGFiZWw6ICdBY2NvdW50JywgaGludDogJ1RoZSB0b2tlbiByZWFjaGVzIG1vcmUgdGhhbiBvbmUuJyB9KTtcbiAgICAgICAgY2hvc2VuID0gYWxsWzBdIS5pZDtcbiAgICAgICAgdWkuZHJvcGRvd24oZi5jb250cm9sLCB7IGxhYmVsOiAnQWNjb3VudCcsIG9wdGlvbnM6IGFsbC5tYXAoKGEpID0+ICh7IHZhbHVlOiBhLmlkLCB0ZXh0OiBhLm5hbWUgfSkpLCB2YWx1ZTogY2hvc2VuLCBvbkNoYW5nZTogKHYpID0+IChjaG9zZW4gPSB2KSB9KTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgYXdhaXQgY3R4LnNhdmUoeyBpZGVudGl0eTogb25lLmlkLCBsYWJlbDogYENsb3VkZmxhcmUgKCR7b25lLm5hbWV9KWAsIGNvbmZpZzogeyBhY2NvdW50SWQ6IG9uZS5pZCwgYWNjb3VudE5hbWU6IG9uZS5uYW1lIH0sIHNlY3JldHM6IHsgVE9LRU46IHZhbHVlIH0sIGhlbGQ6IFsncm93cy5tYW5hZ2UnXSB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICB0b2tlbi5zZXRFcnJvcigoZSBhcyBFcnJvcikubWVzc2FnZSk7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIHNhdmUuc2V0RGlzYWJsZWQoZmFsc2UpO1xuICAgIH1cbiAgfSB9KTtcbn1cblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgQmFzZXNBY2NvdW50cyBleHRlbmRzIFBsdWdpbiB7XG4gIG9ubG9hZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyQWNjb3VudFR5cGUoeyB0eXBlOiAnY2xvdWRmbGFyZScsIG5hbWU6ICdDbG91ZGZsYXJlIChCYXNlcyknLCBkZXNjcmlwdGlvbjogJ0EgdG9rZW4gZm9yIHRoZSByb3dzIG9mIHlvdXIgb25saW5lIGJhc2VzJywgaWNvbjogJ3RhYmxlLTInLCBjb25uZWN0LCBtZXRob2RzIH0pO1xuICB9XG59XG4iLCAiLy8gQXNrcyBDbG91ZGZsYXJlIHdoaWNoIGFjY291bnRzIGEgdG9rZW4gdGhhdCB3YXMganVzdCBwYXN0ZWQgY2FuIHNlZS4gVGhlIHdpbmRvdydzIG93biBgZmV0Y2hgIGNhbm5vdCByZWFkIHdoYXQgYW5vdGhlclxuLy8gc2l0ZSBhbnN3ZXJzLCBzbyB0aGlzIGdvZXMgdGhyb3VnaCBOb2RlLiBUaGUgdG9rZW4gaXMgc2VudCB0byBDbG91ZGZsYXJlIG9ubHksIGFuZCBpcyBpbiBubyBtZXNzYWdlLlxuaW1wb3J0IGh0dHBzIGZyb20gJ25vZGU6aHR0cHMnO1xuaW1wb3J0IHsgQVBJIH0gZnJvbSAnLi90b2tlbic7XG5cbnR5cGUgQXNrID0gKHVybDogc3RyaW5nLCBoZWFkZXJzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+KSA9PiBQcm9taXNlPHsgc3RhdHVzOiBudW1iZXI7IHRleHQ6IHN0cmluZyB9PjtcblxuY29uc3QgYXNrOiBBc2sgPSAodXJsLCBoZWFkZXJzKSA9PlxuICBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgY29uc3QgZmFpbGVkID0gKCkgPT4gcmVqZWN0KG5ldyBFcnJvcignQ2xvdWRmbGFyZSBkaWQgbm90IGFuc3dlci4gQ2hlY2sgeW91ciBjb25uZWN0aW9uIGFuZCB0cnkgYWdhaW4uJykpO1xuICAgIGNvbnN0IHJlcSA9IGh0dHBzLmdldCh1cmwsIHsgaGVhZGVyczogeyAndXNlci1hZ2VudCc6ICdIZWxlbml0ZS1CYXNlcy8wLjEnLCAuLi5oZWFkZXJzIH0sIHRpbWVvdXQ6IDIwXzAwMCB9LCAocmVzKSA9PiB7XG4gICAgICBjb25zdCBwYXJ0czogQnVmZmVyW10gPSBbXTtcbiAgICAgIHJlcy5vbignZGF0YScsIChwOiBCdWZmZXIpID0+IHBhcnRzLnB1c2gocCkpO1xuICAgICAgcmVzLm9uKCdlcnJvcicsIGZhaWxlZCk7XG4gICAgICByZXMub24oJ2VuZCcsICgpID0+IHJlc29sdmUoeyBzdGF0dXM6IHJlcy5zdGF0dXNDb2RlID8/IDAsIHRleHQ6IEJ1ZmZlci5jb25jYXQocGFydHMpLnRvU3RyaW5nKCd1dGY4JykgfSkpO1xuICAgIH0pO1xuICAgIHJlcS5vbigndGltZW91dCcsICgpID0+IHJlcS5kZXN0cm95KG5ldyBFcnJvcigndGltZW91dCcpKSk7XG4gICAgcmVxLm9uKCdlcnJvcicsIGZhaWxlZCk7XG4gIH0pO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gYWNjb3VudHNPZih0b2tlbjogc3RyaW5nLCByZXF1ZXN0OiBBc2sgPSBhc2spOiBQcm9taXNlPHsgaWQ6IHN0cmluZzsgbmFtZTogc3RyaW5nIH1bXT4ge1xuICBpZiAoIS9eW1xceDIxLVxceDdlXSskLy50ZXN0KHRva2VuKSkgdGhyb3cgbmV3IEVycm9yKCdUaGF0IGlzIG5vdCBhIHRva2VuOiBpdCBoYXMgc3BhY2VzIG9yIG90aGVyIGNoYXJhY3RlcnMgaW4gaXQuJyk7XG4gIGNvbnN0IHJlcyA9IGF3YWl0IHJlcXVlc3QoYCR7QVBJfS9hY2NvdW50c2AsIHsgYXV0aG9yaXphdGlvbjogYEJlYXJlciAke3Rva2VufWAgfSk7XG4gIGxldCBzYWlkOiBhbnkgPSBudWxsO1xuICB0cnkge1xuICAgIHNhaWQgPSBKU09OLnBhcnNlKHJlcy50ZXh0KTtcbiAgfSBjYXRjaCB7fVxuICBpZiAocmVzLnN0YXR1cyAhPT0gMjAwIHx8ICFzYWlkPy5zdWNjZXNzKSB7XG4gICAgdGhyb3cgbmV3IEVycm9yKHNhaWQ/LmVycm9ycz8uWzBdPy5tZXNzYWdlID8gYENsb3VkZmxhcmUgcmVmdXNlZCB0aGUgdG9rZW46ICR7c2FpZC5lcnJvcnNbMF0ubWVzc2FnZX1gIDogYENsb3VkZmxhcmUgYW5zd2VyZWQgJHtyZXMuc3RhdHVzfS4gVHJ5IGFnYWluIGluIGEgbWludXRlLmApO1xuICB9XG4gIHJldHVybiAoc2FpZC5yZXN1bHQgPz8gW10pLm1hcCgoYTogYW55KSA9PiAoeyBpZDogU3RyaW5nKGEuaWQpLCBuYW1lOiBTdHJpbmcoYS5uYW1lKSB9KSk7XG59XG4iLCAiLy8gV2hhdCB0aGUgc3RvcmVkIENsb3VkZmxhcmUgdG9rZW4gaXMgdXNlZCBmb3I6IEQxLCBhbmQgbm90aGluZyBlbHNlLiBhY2NvdW50cy50cyBvZmZlcnMgaXQgYXMgYW4gYWNjb3VudCB0eXBlOyBhIHJlcXVlc3Rcbi8vIG5hbWVzIG5vIGFjY291bnQgaWQsIGFuZCBvbmx5IHRoZSBvbmVzIGxpc3RlZCBoZXJlIGdvIG91dC5cblxuLyoqIGA8cGx1Z2luIGlkPjo8dHlwZT5gLCBhcyBIZWxlbml0ZSBuYW1lcyBpdC4gKi9cbmV4cG9ydCBjb25zdCBBQ0NPVU5UX1RZUEUgPSAnaGVsZW5pdGUtYmFzZXM6Y2xvdWRmbGFyZSc7XG5leHBvcnQgY29uc3QgQVBJID0gJ2h0dHBzOi8vYXBpLmNsb3VkZmxhcmUuY29tL2NsaWVudC92NCc7XG4vKiogQWxsIG9ubGluZSBiYXNlcyBvZiBvbmUgQ2xvdWRmbGFyZSBhY2NvdW50IHNoYXJlIHRoaXMgZGF0YWJhc2UsIGEgdGFibGUgZWFjaC4gKi9cbmV4cG9ydCBjb25zdCBEQVRBQkFTRSA9ICdoZWxlbml0ZS1iYXNlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQXBpUmVxdWVzdCB7XG4gIG1ldGhvZDogJ0dFVCcgfCAnUE9TVCc7XG4gIC8qKiBCZWxvdyB0aGUgYWNjb3VudDogYC9kMS9kYXRhYmFzZVx1MjAyNmAuICovXG4gIHBhdGg6IHN0cmluZztcbiAgYm9keT86IHVua25vd247XG59XG5cbmNvbnN0IExJU1QgPSBgL2QxL2RhdGFiYXNlP25hbWU9JHtEQVRBQkFTRX1gO1xuY29uc3QgUVVFUlkgPSAvXlxcL2QxXFwvZGF0YWJhc2VcXC9bMC05YS1mXXs4fS1bMC05YS1mXXs0fS1bMC05YS1mXXs0fS1bMC05YS1mXXs0fS1bMC05YS1mXXsxMn1cXC9xdWVyeSQvO1xuXG5leHBvcnQgZnVuY3Rpb24gcmVxdWVzdFVybChyOiBBcGlSZXF1ZXN0LCBhY2NvdW50SWQ6IHN0cmluZyk6IHN0cmluZyB7XG4gIGNvbnN0IGFsbG93ZWQgPSByLm1ldGhvZCA9PT0gJ0dFVCcgPyByLnBhdGggPT09IExJU1QgOiByLm1ldGhvZCA9PT0gJ1BPU1QnICYmIChyLnBhdGggPT09ICcvZDEvZGF0YWJhc2UnIHx8IFFVRVJZLnRlc3Qoci5wYXRoKSk7XG4gIGlmICghYWxsb3dlZCkgdGhyb3cgbmV3IEVycm9yKGBCYXNlcyBkb2VzIG5vdCBhc2sgQ2xvdWRmbGFyZSBmb3IgJHtyLm1ldGhvZH0gJHtyLnBhdGh9LmApO1xuICBpZiAoIS9eWzAtOWEtZl17MzJ9JC8udGVzdChhY2NvdW50SWQpKSB0aHJvdyBuZXcgRXJyb3IoJ1RoaXMgQ2xvdWRmbGFyZSBhY2NvdW50IGhhcyBubyB2YWxpZCBhY2NvdW50IGlkLiBDb25uZWN0IGl0IGFnYWluLicpO1xuICByZXR1cm4gYCR7QVBJfS9hY2NvdW50cy8ke2FjY291bnRJZH0ke3IucGF0aH1gO1xufVxuXG4vKiogVGhlIHBlcm1pc3Npb24gdGhlIHRva2VuIG5lZWRzLCBhcyBDbG91ZGZsYXJlJ3MgdG9rZW4gcGFnZSBuYW1lcyBpdC4gKi9cbmV4cG9ydCBjb25zdCBQRVJNSVNTSU9OID0gJ0FjY291bnQ6IEQxLCBFZGl0Jztcbi8qKiBDbG91ZGZsYXJlJ3Mgb3duIGxpbmsgdG8gdGhlIHRva2VuIHBhZ2Ugb2YgdGhlIGFjY291bnQgdGhhdCBpcyBvcGVuIHRoZXJlLiAqL1xuZXhwb3J0IGNvbnN0IFRPS0VOX1BBR0UgPSAnaHR0cHM6Ly9kYXNoLmNsb3VkZmxhcmUuY29tLz90bz0vOmFjY291bnQvYXBpLXRva2Vucyc7XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFHQSxzQkFBdUI7QUFDdkIsc0JBQW1COzs7QUNGbkIsd0JBQWtCOzs7QUNHWCxJQUFNLE1BQU07QUFFWixJQUFNLFdBQVc7QUFTeEIsSUFBTSxPQUFPLHFCQUFxQixRQUFRO0FBQzFDLElBQU0sUUFBUTtBQUVQLFNBQVMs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
