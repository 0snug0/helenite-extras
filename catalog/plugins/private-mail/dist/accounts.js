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
  bodyOf: () => bodyOf,
  default: () => PrivateMailAccounts,
  methods: () => methods
});
module.exports = __toCommonJS(accounts_exports);
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/send/check-key.ts
var import_node_https = __toESM(require("https"), 1);

// src/send/resend.ts
var API = "https://api.resend.com";

// src/send/check-key.ts
var ask = (url, headers) => new Promise((resolve, reject) => {
  const failed = () => reject(new Error("Resend did not answer. Check your connection and try again."));
  const req = import_node_https.default.get(url, { headers: { "user-agent": "Helenite-Private-Mail/0.1", ...headers }, timeout: 2e4 }, (res) => {
    const parts = [];
    res.on("data", (p) => parts.push(p));
    res.on("error", failed);
    res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString("utf8") }));
  });
  req.on("timeout", () => req.destroy(new Error("timeout")));
  req.on("error", failed);
});
async function checkKey(key, request = ask) {
  if (!/^re_[\x21-\x7e]+$/.test(key)) throw new Error("That is not a Resend key: those start with \u201Cre_\u201D.");
  const { status, text } = await request(`${API}/domains`, { authorization: `Bearer ${key}` });
  if (status === 200) return;
  let said = {};
  try {
    said = JSON.parse(text) ?? {};
  } catch {
  }
  if (said.name === "restricted_api_key" && status === 401) return;
  throw new Error(said.message ? `Resend refused the key: ${said.message}` : `Resend answered ${status}. Try again in a minute.`);
}

// src/accounts.ts
var bodyOf = (mail) => JSON.stringify(mail).replace(/\{(?=\{)/g, "\\u007b");
var methods = {
  async send(_account, ctx, { once, mail }) {
    const { status, text } = await ctx.fetch({
      url: `${API}/emails`,
      method: "POST",
      headers: { authorization: "Bearer {{secret:KEY}}", "content-type": "application/json", "user-agent": "Helenite-Private-Mail/0.1", "idempotency-key": once },
      body: bodyOf(mail)
    });
    return { status, text };
  }
};
function connect(el, ctx) {
  el.createEl("p", { text: "Make a key at Resend with \u201CSending access\u201D, after you verified a domain of your own there." });
  import_helenite.ui.button(el.createEl("p"), { text: "Open Resend\u2019s key page", icon: "arrow-up-right", onClick: () => void window.open("https://resend.com/api-keys") });
  const field = import_helenite.ui.field(el, { label: "Key", hint: "Kept in your keychain. No project or agent can read it.", fill: true });
  const input = import_helenite.ui.textInput(field.control, { secret: true, placeholder: "re_\u2026", onInput: () => field.setError(null) });
  const save = import_helenite.ui.button(el, { text: ctx.accountId ? "Save" : "Connect", variant: "primary", onClick: async () => {
    const key = input.value.trim();
    if (!key) return field.setError("Paste the key.");
    save.setBusy(true);
    try {
      await checkKey(key);
      await ctx.save({ identity: "resend", label: "Resend", secrets: { KEY: key }, held: ["mail.send"] });
    } catch (e) {
      field.setError(e.message);
    } finally {
      save.setBusy(false);
    }
  } });
}
var PrivateMailAccounts = class extends import_obsidian.Plugin {
  onload() {
    this.registerAccountType({ type: "resend", name: "Resend", description: "A key that sends the mail you write in Private Mail", icon: "send", connect, methods });
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  bodyOf,
  methods
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2FjY291bnRzLnRzIiwgIi4uL3NyYy9zZW5kL2NoZWNrLWtleS50cyIsICIuLi9zcmMvc2VuZC9yZXNlbmQudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8vIFRoZSBhY2NvdW50LXR5cGUgZW50cnkgKGBoZWxlbml0ZS5hY2NvdW50cy5tYWluYCk6IGEgUmVzZW5kIGtleSwga2VwdCBpbiB0aGUga2V5Y2hhaW4gYnkgSGVsZW5pdGUuIEl0IGxvYWRzIGluIGV2ZXJ5IHdpbmRvd1xuLy8gd2hpbGUgdGhlIHBsdWdpbiBpcyBvbiBmb3IgYWxsIHByb2plY3RzLiBBIHJlcXVlc3QgY2FycmllcyBge3tzZWNyZXQ6S0VZfX1gLCB3aGljaCBIZWxlbml0ZSdzIG1haW4gcHJvY2VzcyBmaWxscyBpbi5cbmltcG9ydCB7IFBsdWdpbiB9IGZyb20gJ29ic2lkaWFuJztcbmltcG9ydCB7IHVpIH0gZnJvbSAnaGVsZW5pdGUnO1xuaW1wb3J0IHsgY2hlY2tLZXkgfSBmcm9tICcuL3NlbmQvY2hlY2sta2V5JztcbmltcG9ydCB7IEFQSSwgdHlwZSBSZXNlbmRBbnN3ZXIsIHR5cGUgUmVzZW5kTWFpbCwgdHlwZSBSZXNlbmRSZXF1ZXN0IH0gZnJvbSAnLi9zZW5kL3Jlc2VuZCc7XG5cbmludGVyZmFjZSBDYWxscyB7IGZldGNoKHI6IHsgdXJsOiBzdHJpbmc7IG1ldGhvZDogc3RyaW5nOyBoZWFkZXJzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+OyBib2R5Pzogc3RyaW5nIH0pOiBQcm9taXNlPFJlc2VuZEFuc3dlcj4gfVxuXG4vKipcbiAqIFRoZSBtYWlsIGFzIEpTT04sIHdpdGggbm8gYHt7YCBpbiBpdDogSGVsZW5pdGUgZmlsbHMgcGxhY2Vob2xkZXJzIGluIGEgYm9keSB0b28sIHNvIGEgbWFpbCB0aGF0IHF1b3RlcyBge3tzZWNyZXQ6S0VZfX1gIHdvdWxkXG4gKiBjYXJyeSB0aGUga2V5IHRvIHdob2V2ZXIgZ2V0cyBpdC4gSW4gSlNPTiB0d28gYnJhY2VzIHRvZ2V0aGVyIGFyZSBvbmx5IGV2ZXIgaW5zaWRlIGEgdGV4dCwgd2hlcmUgYFxcXFx1MDA3YmAgaXMgdGhlIHNhbWUgYnJhY2UuXG4gKi9cbmV4cG9ydCBjb25zdCBib2R5T2YgPSAobWFpbDogUmVzZW5kTWFpbCk6IHN0cmluZyA9PiBKU09OLnN0cmluZ2lmeShtYWlsKS5yZXBsYWNlKC9cXHsoPz1cXHspL2csICdcXFxcdTAwN2InKTtcblxuZXhwb3J0IGNvbnN0IG1ldGhvZHMgPSB7XG4gIGFzeW5jIHNlbmQoX2FjY291bnQ6IHVua25vd24sIGN0eDogQ2FsbHMsIHsgb25jZSwgbWFpbCB9OiBSZXNlbmRSZXF1ZXN0KTogUHJvbWlzZTxSZXNlbmRBbnN3ZXI+IHtcbiAgICBjb25zdCB7IHN0YXR1cywgdGV4dCB9ID0gYXdhaXQgY3R4LmZldGNoKHtcbiAgICAgIHVybDogYCR7QVBJfS9lbWFpbHNgLFxuICAgICAgbWV0aG9kOiAnUE9TVCcsXG4gICAgICBoZWFkZXJzOiB7IGF1dGhvcml6YXRpb246ICdCZWFyZXIge3tzZWNyZXQ6S0VZfX0nLCAnY29udGVudC10eXBlJzogJ2FwcGxpY2F0aW9uL2pzb24nLCAndXNlci1hZ2VudCc6ICdIZWxlbml0ZS1Qcml2YXRlLU1haWwvMC4xJywgJ2lkZW1wb3RlbmN5LWtleSc6IG9uY2UgfSxcbiAgICAgIGJvZHk6IGJvZHlPZihtYWlsKSxcbiAgICB9KTtcbiAgICByZXR1cm4geyBzdGF0dXMsIHRleHQgfTtcbiAgfSxcbn07XG5cbmZ1bmN0aW9uIGNvbm5lY3QoZWw6IEhUTUxFbGVtZW50LCBjdHg6IHsgYWNjb3VudElkPzogc3RyaW5nOyBzYXZlKG86IG9iamVjdCk6IFByb21pc2U8dW5rbm93bj4gfSk6IHZvaWQge1xuICBlbC5jcmVhdGVFbCgncCcsIHsgdGV4dDogJ01ha2UgYSBrZXkgYXQgUmVzZW5kIHdpdGggXHUyMDFDU2VuZGluZyBhY2Nlc3NcdTIwMUQsIGFmdGVyIHlvdSB2ZXJpZmllZCBhIGRvbWFpbiBvZiB5b3VyIG93biB0aGVyZS4nIH0pO1xuICB1aS5idXR0b24oZWwuY3JlYXRlRWwoJ3AnKSwgeyB0ZXh0OiAnT3BlbiBSZXNlbmRcdTIwMTlzIGtleSBwYWdlJywgaWNvbjogJ2Fycm93LXVwLXJpZ2h0Jywgb25DbGljazogKCkgPT4gdm9pZCB3aW5kb3cub3BlbignaHR0cHM6Ly9yZXNlbmQuY29tL2FwaS1rZXlzJykgfSk7XG4gIGNvbnN0IGZpZWxkID0gdWkuZmllbGQoZWwsIHsgbGFiZWw6ICdLZXknLCBoaW50OiAnS2VwdCBpbiB5b3VyIGtleWNoYWluLiBObyBwcm9qZWN0IG9yIGFnZW50IGNhbiByZWFkIGl0LicsIGZpbGw6IHRydWUgfSk7XG4gIGNvbnN0IGlucHV0ID0gdWkudGV4dElucHV0KGZpZWxkLmNvbnRyb2wsIHsgc2VjcmV0OiB0cnVlLCBwbGFjZWhvbGRlcjogJ3JlX1x1MjAyNicsIG9uSW5wdXQ6ICgpID0+IGZpZWxkLnNldEVycm9yKG51bGwpIH0pO1xuICBjb25zdCBzYXZlID0gdWkuYnV0dG9uKGVsLCB7IHRleHQ6IGN0eC5hY2NvdW50SWQgPyAnU2F2ZScgOiAnQ29ubmVjdCcsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogYXN5bmMgKCkgPT4ge1xuICAgIGNvbnN0IGtleSA9IGlucHV0LnZhbHVlLnRyaW0oKTtcbiAgICBpZiAoIWtleSkgcmV0dXJuIGZpZWxkLnNldEVycm9yKCdQYXN0ZSB0aGUga2V5LicpO1xuICAgIHNhdmUuc2V0QnVzeSh0cnVlKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2hlY2tLZXkoa2V5KTtcbiAgICAgIGF3YWl0IGN0eC5zYXZlKHsgaWRlbnRpdHk6ICdyZXNlbmQnLCBsYWJlbDogJ1Jlc2VuZCcsIHNlY3JldHM6IHsgS0VZOiBrZXkgfSwgaGVsZDogWydtYWlsLnNlbmQnXSB9KTtcbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICBmaWVsZC5zZXRFcnJvcigoZSBhcyBFcnJvcikubWVzc2FnZSk7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIHNhdmUuc2V0QnVzeShmYWxzZSk7XG4gICAgfVxuICB9IH0pO1xufVxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBQcml2YXRlTWFpbEFjY291bnRzIGV4dGVuZHMgUGx1Z2luIHtcbiAgb25sb2FkKCk6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0ZXJBY2NvdW50VHlwZSh7IHR5cGU6ICdyZXNlbmQnLCBuYW1lOiAnUmVzZW5kJywgZGVzY3JpcHRpb246ICdBIGtleSB0aGF0IHNlbmRzIHRoZSBtYWlsIHlvdSB3cml0ZSBpbiBQcml2YXRlIE1haWwnLCBpY29uOiAnc2VuZCcsIGNvbm5lY3QsIG1ldGhvZHMgfSk7XG4gIH1cbn1cbiIsICIvLyBBc2tzIFJlc2VuZCB3aGV0aGVyIGEga2V5IHRoYXQgd2FzIGp1c3QgcGFzdGVkIGlzIGdvb2QuIFRoZSB3aW5kb3cncyBvd24gYGZldGNoYCBjYW5ub3QgcmVhZCB3aGF0IGFub3RoZXIgc2l0ZSBhbnN3ZXJzLCBzb1xuLy8gdGhpcyBnb2VzIHRocm91Z2ggTm9kZS4gVGhlIGtleSBpcyBzZW50IHRvIFJlc2VuZCBvbmx5LCBhbmQgaXMgaW4gbm8gbWVzc2FnZS5cbmltcG9ydCBodHRwcyBmcm9tICdub2RlOmh0dHBzJztcbmltcG9ydCB7IEFQSSwgdHlwZSBSZXNlbmRBbnN3ZXIgfSBmcm9tICcuL3Jlc2VuZCc7XG5cbnR5cGUgQXNrID0gKHVybDogc3RyaW5nLCBoZWFkZXJzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+KSA9PiBQcm9taXNlPFJlc2VuZEFuc3dlcj47XG5cbmNvbnN0IGFzazogQXNrID0gKHVybCwgaGVhZGVycykgPT5cbiAgbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGNvbnN0IGZhaWxlZCA9ICgpID0+IHJlamVjdChuZXcgRXJyb3IoJ1Jlc2VuZCBkaWQgbm90IGFuc3dlci4gQ2hlY2sgeW91ciBjb25uZWN0aW9uIGFuZCB0cnkgYWdhaW4uJykpO1xuICAgIGNvbnN0IHJlcSA9IGh0dHBzLmdldCh1cmwsIHsgaGVhZGVyczogeyAndXNlci1hZ2VudCc6ICdIZWxlbml0ZS1Qcml2YXRlLU1haWwvMC4xJywgLi4uaGVhZGVycyB9LCB0aW1lb3V0OiAyMF8wMDAgfSwgKHJlcykgPT4ge1xuICAgICAgY29uc3QgcGFydHM6IEJ1ZmZlcltdID0gW107XG4gICAgICByZXMub24oJ2RhdGEnLCAocDogQnVmZmVyKSA9PiBwYXJ0cy5wdXNoKHApKTtcbiAgICAgIHJlcy5vbignZXJyb3InLCBmYWlsZWQpO1xuICAgICAgcmVzLm9uKCdlbmQnLCAoKSA9PiByZXNvbHZlKHsgc3RhdHVzOiByZXMuc3RhdHVzQ29kZSA/PyAwLCB0ZXh0OiBCdWZmZXIuY29uY2F0KHBhcnRzKS50b1N0cmluZygndXRmOCcpIH0pKTtcbiAgICB9KTtcbiAgICByZXEub24oJ3RpbWVvdXQnLCAoKSA9PiByZXEuZGVzdHJveShuZXcgRXJyb3IoJ3RpbWVvdXQnKSkpO1xuICAgIHJlcS5vbignZXJyb3InLCBmYWlsZWQpO1xuICB9KTtcblxuLyoqIFRocm93cyBhIHNlbnRlbmNlIHRvIHNob3cgd2hlbiB0aGUga2V5IGlzIHJlZnVzZWQuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY2hlY2tLZXkoa2V5OiBzdHJpbmcsIHJlcXVlc3Q6IEFzayA9IGFzayk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoIS9ecmVfW1xceDIxLVxceDdlXSskLy50ZXN0KGtleSkpIHRocm93IG5ldyBFcnJvcignVGhhdCBpcyBub3QgYSBSZXNlbmQga2V5OiB0aG9zZSBzdGFydCB3aXRoIFx1MjAxQ3JlX1x1MjAxRC4nKTtcbiAgY29uc3QgeyBzdGF0dXMsIHRleHQgfSA9IGF3YWl0IHJlcXVlc3QoYCR7QVBJfS9kb21haW5zYCwgeyBhdXRob3JpemF0aW9uOiBgQmVhcmVyICR7a2V5fWAgfSk7XG4gIGlmIChzdGF0dXMgPT09IDIwMCkgcmV0dXJuO1xuICBsZXQgc2FpZDogeyBuYW1lPzogc3RyaW5nOyBtZXNzYWdlPzogc3RyaW5nIH0gPSB7fTtcbiAgdHJ5IHtcbiAgICBzYWlkID0gSlNPTi5wYXJzZSh0ZXh0KSA/PyB7fTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gU2FpZCBiZWxvdy5cbiAgfVxuICAvLyBBIGtleSB0aGF0IG1heSBvbmx5IHNlbmQgY2Fubm90IGxpc3QgZG9tYWlucy4gSXQgaXMgdGhlIGJldHRlciBvbmUgdG8gaGF2ZSBoZXJlLlxuICBpZiAoc2FpZC5uYW1lID09PSAncmVzdHJpY3RlZF9hcGlfa2V5JyAmJiBzdGF0dXMgPT09IDQwMSkgcmV0dXJuO1xuICB0aHJvdyBuZXcgRXJyb3Ioc2FpZC5tZXNzYWdlID8gYFJlc2VuZCByZWZ1c2VkIHRoZSBrZXk6ICR7c2FpZC5tZXNzYWdlfWAgOiBgUmVzZW5kIGFuc3dlcmVkICR7c3RhdHVzfS4gVHJ5IGFnYWluIGluIGEgbWludXRlLmApO1xufVxuIiwgIi8vIFdoYXQgaXMgc2VudCB0byBSZXNlbmQsIGFuZCB3aGF0IGl0cyBhbnN3ZXJzIG1lYW4uIFRoZSBrZXkgaXMgbm90IGhlcmU6IGBhY2NvdW50cy50c2Agc2VuZHMsIHdpdGggdGhlIGtleSB0aGF0IEhlbGVuaXRlIGtlZXBzLlxuLy8gQVBJOiBodHRwczovL3Jlc2VuZC5jb20vZG9jcy9hcGktcmVmZXJlbmNlL2VtYWlscy9zZW5kLWVtYWlsXG5cbi8qKiBUaGUgYWNjb3VudCB0eXBlIG9mIGBhY2NvdW50cy50c2A6IGBhcHAuYWNjb3VudHMuY29ubmVjdChSRVNFTkRfVFlQRSwgZWwpYCBkcmF3cyBpdHMgZm9ybS4gKi9cbmV4cG9ydCBjb25zdCBSRVNFTkRfVFlQRSA9ICdwcml2YXRlLW1haWw6cmVzZW5kJztcbmV4cG9ydCBjb25zdCBBUEkgPSAnaHR0cHM6Ly9hcGkucmVzZW5kLmNvbSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVzZW5kTWFpbCB7XG4gIGZyb206IHN0cmluZztcbiAgdG86IHN0cmluZ1tdO1xuICBzdWJqZWN0OiBzdHJpbmc7XG4gIHRleHQ6IHN0cmluZztcbiAgcmVwbHlfdG8/OiBzdHJpbmc7XG4gIGhlYWRlcnM/OiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJlc2VuZFJlcXVlc3Qge1xuICAvKiogUmVzZW5kIHNlbmRzIG9uZSBrZXkgb25jZSwgd2l0aGluIDI0IGhvdXJzLiAqL1xuICBvbmNlOiBzdHJpbmc7XG4gIG1haWw6IFJlc2VuZE1haWw7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVzZW5kQW5zd2VyIHtcbiAgc3RhdHVzOiBudW1iZXI7XG4gIHRleHQ6IHN0cmluZztcbn1cblxuLyoqIE51bGw6IGl0IHdhcyBzZW50LiBga2V5YDogdGhlIGtleSBpcyB3aGF0IGlzIHdyb25nLiBgdW5zdXJlYDogaXQgbWF5IGhhdmUgYmVlbiBzZW50LiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlYWRBbnN3ZXIoeyBzdGF0dXMsIHRleHQgfTogUmVzZW5kQW5zd2VyKTogeyBtZXNzYWdlOiBzdHJpbmc7IGtleT86IGJvb2xlYW47IHVuc3VyZT86IGJvb2xlYW4gfSB8IG51bGwge1xuICBpZiAoc3RhdHVzID49IDIwMCAmJiBzdGF0dXMgPCAzMDApIHJldHVybiBudWxsO1xuICBsZXQgc2FpZCA9IHsgbmFtZTogJycsIG1lc3NhZ2U6ICcnIH07XG4gIHRyeSB7XG4gICAgY29uc3QgeyBuYW1lLCBtZXNzYWdlIH0gPSBKU09OLnBhcnNlKHRleHQpIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+O1xuICAgIHNhaWQgPSB7IG5hbWU6IFN0cmluZyhuYW1lID8/ICcnKSwgbWVzc2FnZTogU3RyaW5nKG1lc3NhZ2UgPz8gJycpIH07XG4gIH0gY2F0Y2gge1xuICAgIC8vIE5vdCBmcm9tIFJlc2VuZCBpdHNlbGYsIHN1Y2ggYXMgYSBwcm94eSdzIHBhZ2UuXG4gIH1cbiAgY29uc3QgdW5zdXJlID0gc3RhdHVzID49IDUwMCB8fCBzYWlkLm5hbWUgPT09ICdjb25jdXJyZW50X2lkZW1wb3RlbnRfcmVxdWVzdHMnO1xuICBjb25zdCBrZXkgPSBzdGF0dXMgPT09IDQwMSB8fCAvX2FwaV9rZXkkLy50ZXN0KHNhaWQubmFtZSk7XG4gIHJldHVybiB7IG1lc3NhZ2U6IHNhaWQubWVzc2FnZSB8fCBgaXQgYW5zd2VyZWQgJHtzdGF0dXN9YCwgLi4uKGtleSAmJiB7IGtleSB9KSwgLi4uKHVuc3VyZSAmJiB7IHVuc3VyZSB9KSB9O1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFFQSxzQkFBdUI7QUFDdkIsc0JBQW1COzs7QUNEbkIsd0JBQWtCOzs7QUNHWCxJQUFNLE1BQU07OztBREVuQixJQUFNLE1BQVcsQ0FBQyxLQUFLLFlBQ3JCLElBQUksUUFBUSxDQUFDLFNBQVMsV0FBVztBQUMvQixRQUFNLFNBQVMsTUFBTSxPQUFPLElBQUksTUFBTSw2REFBNkQsQ0FBQztBQUNwRyxRQUFNLE1BQU0sa0JBQUFBLFFBQU0sSUFBSSxLQUFLLEVBQUUsU0FBUyxFQUFFLGNBQWMsNkJBQTZCLEdBQUcsUUFBUSxHQUFHLFNBQVMsSUFBTyxHQUFHLENBQUMsUUFBUTtBQUMzSCxVQUFNLFFBQWtCLENBQUM7QUFDekIsUUFBSSxHQUFHLFFBQVEsQ0FBQyxNQUFjLE1BQU0sS0FBSyxDQUFDLENBQUM7QUFDM0MsUUFBSSxHQUFHLFNBQVMsTUFBTTtBQUN0QixRQUFJLEdBQUcsT0FBTyxNQUFNLFFBQVEsRUFBRSxRQUFRLElBQUksY0FBYyxHQUFHLE1BQU0sT0FBTyxPQUFPLEtBQUssRUFBRSxTQUFTLE1BQU0sRUFBRSxDQUFDLENBQUM7QUFBQSxFQUMzRyxDQUFDO0FBQ0QsTUFBSSxHQUFHLFdBQVcsTUFBTSxJQUFJLFFBQVEsSUFBSSxNQUFNLFNBQVMsQ0FBQyxDQUFDO0FBQ3pELE1BQUksR0FBRyxTQUFTLE1BQU07QUFDeEIsQ0FBQztBQUdILGVBQXNCLFNBQVMsS0FBYSxVQUFlLEtBQW9CO0FBQzdFLE1BQUksQ0FBQyxvQkFBb0IsS0FBSyxHQUFHLEVBQUcsT0FBTSxJQUFJLE1BQU0sNkRBQW1EO0FBQ3ZHLFFBQU0sRUFBRSxRQUFRLEtBQUssSUFBSSxNQUFNLFFBQVEsR0FBRyxHQUFHLFlBQVksRUFBRSxlQUFlLFVBQVUsR0FBRyxHQUFHLENBQUM7QUFDM0YsTUFBSSxXQUFXLElBQUs7QUFDcEIsTUFBSSxPQUE0QyxDQUFDO0FBQ2pELE1BQUk7QUFDRixXQUFPLEtBQUssTUFBTSxJQUFJLEtBQUssQ0FBQztBQUFBLEVBQzlCLFFBQVE7QUFBQSxFQUVSO0FBRUEsTUFBSSxLQUFLLFNBQVMsd0JBQXdCLFdBQVcsSUFBSztBQUMxRCxRQUFNLElBQUksTUFBTSxLQUFLLFVBQVUsMkJBQTJCLEtBQUssT0FBTyxLQUFLLG1CQUFtQixNQUFNLDBCQUEwQjtBQUNoSTs7O0FEckJPLElBQU0sU0FBUyxDQUFDLFNBQTZCLEtBQUssVUFBVSxJQUFJLEVBQUUsUUFBUSxhQUFhLFNBQVM7QUFFaEcsSUFBTSxVQUFVO0FBQUEsRUFDckIsTUFBTSxLQUFLLFVBQW1CLEtBQVksRUFBRSxNQUFNLEtBQUssR0FBeUM7QUFDOUYsVUFBTSxFQUFFLFFBQVEsS0FBSyxJQUFJLE1BQU0sSUFBSSxNQUFNO0FBQUEsTUFDdkMsS0FBSyxHQUFHLEdBQUc7QUFBQSxNQUNYLFFBQVE7QUFBQSxNQUNSLFNBQVMsRUFBRSxlQUFlLHlCQUF5QixnQkFBZ0Isb0JBQW9CLGNBQWMsNkJBQTZCLG1CQUFtQixLQUFLO0FBQUEsTUFDMUosTUFBTSxPQUFPLElBQUk7QUFBQSxJQUNuQixDQUFDO0FBQ0QsV0FBTyxFQUFFLFFBQVEsS0FBSztBQUFBLEVBQ3hCO0FBQ0Y7QUFFQSxTQUFTLFFBQVEsSUFBaUIsS0FBc0U7QUFDdEcsS0FBRyxTQUFTLEtBQUssRUFBRSxNQUFNLHVHQUE2RixDQUFDO0FBQ3ZILHFCQUFHLE9BQU8sR0FBRyxTQUFTLEdBQUcsR0FBRyxFQUFFLE1BQU0sK0JBQTBCLE1BQU0sa0JBQWtCLFNBQVMsTUFBTSxLQUFLLE9BQU8sS0FBSyw2QkFBNkIsRUFBRSxDQUFDO0FBQ3RKLFFBQU0sUUFBUSxtQkFBRyxNQUFNLElBQUksRUFBRSxPQUFPLE9BQU8sTUFBTSwyREFBMkQsTUFBTSxLQUFLLENBQUM7QUFDeEgsUUFBTSxRQUFRLG1CQUFHLFVBQVUsTUFBTSxTQUFTLEVBQUUsUUFBUSxNQUFNLGFBQWEsYUFBUSxTQUFTLE1BQU0sTUFBTSxTQUFTLElBQUksRUFBRSxDQUFDO0FBQ3BILFFBQU0sT0FBTyxtQkFBRyxPQUFPLElBQUksRUFBRSxNQUFNLElBQUksWUFBWSxTQUFTLFdBQVcsU0FBUyxXQUFXLFNBQVMsWUFBWTtBQUM5RyxVQUFNLE1BQU0sTUFBTSxNQUFNLEtBQUs7QUFDN0IsUUFBSSxDQUFDLElBQUssUUFBTyxNQUFNLFNBQVMsZ0JBQWdCO0FBQ2hELFNBQUssUUFBUSxJQUFJO0FBQ2pCLFFBQUk7QUFDRixZQUFNLFNBQVMsR0FBRztBQUNsQixZQUFNLElBQUksS0FBSyxFQUFFLFVBQVUsVUFBVSxPQUFPLFVBQVUsU0FBUyxFQUFFLEtBQUssSUFBSSxHQUFHLE1BQU0sQ0FBQyxXQUFXLEVBQUUsQ0FBQztBQUFBLElBQ3BHLFNBQVMsR0FBRztBQUNWLFlBQU0sU0FBVSxFQUFZLE9BQU87QUFBQSxJQUNyQyxVQUFFO0FBQ0EsV0FBSyxRQUFRLEtBQUs7QUFBQSxJQUNwQjtBQUFBLEVBQ0YsRUFBRSxDQUFDO0FBQ0w7QUFFQSxJQUFxQixzQkFBckIsY0FBaUQsdUJBQU87QUFBQSxFQUN0RCxTQUFlO0FBQ2IsU0FBSyxvQkFBb0IsRUFBRSxNQUFNLFVBQVUsTUFBTSxVQUFVLGFBQWEsdURBQXVELE1BQU0sUUFBUSxTQUFTLFFBQVEsQ0FBQztBQUFBLEVBQ2pLO0FBQ0Y7IiwKICAibmFtZXMiOiBbImh0dHBzIl0KfQo=
