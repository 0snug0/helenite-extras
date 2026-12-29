var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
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
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/accounts.ts
var accounts_exports = {};
__export(accounts_exports, {
  decode: () => decode,
  default: () => LetterboxdAccountsEntry,
  letterboxd: () => letterboxd,
  parseDiaryRss: () => parseDiaryRss,
  parseWatchlist: () => parseWatchlist
});
module.exports = __toCommonJS(accounts_exports);
var import_obsidian = require("obsidian");
var import_helenite = require("helenite");

// src/logo.ts
var LOGO_ICON = "letterboxd-account-logo";
var LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M8.224 14.352a4.447 4.447 0 0 1-3.775 2.092C1.992 16.444 0 14.454 0 12s1.992-4.444 4.45-4.444c1.592 0 2.988.836 3.774 2.092-.427.682-.673 1.488-.673 2.352s.246 1.67.673 2.352zM15.101 12c0-.864.247-1.67.674-2.352-.786-1.256-2.183-2.092-3.775-2.092s-2.989.836-3.775 2.092c.427.682.674 1.488.674 2.352s-.247 1.67-.674 2.352c.786 1.256 2.183 2.092 3.775 2.092s2.989-.836 3.775-2.092A4.42 4.42 0 0 1 15.1 12zm4.45-4.444a4.447 4.447 0 0 0-3.775 2.092c.427.682.673 1.488.673 2.352s-.246 1.67-.673 2.352a4.447 4.447 0 0 0 3.775 2.092C22.008 16.444 24 14.454 24 12s-1.992-4.444-4.45-4.444z"/></svg>';

// src/accounts.ts
var ORIGIN = "https://letterboxd.com";
var USERNAME = /^[A-Za-z0-9_-]+$/;
var HEADERS = { Accept: "text/html,application/xml", "User-Agent": "Helenite/0.1 (personal project app)" };
var codePoint = (n) => Number.isInteger(n) && n > 0 && n <= 1114111 && !(n >= 55296 && n <= 57343) ? String.fromCodePoint(n) : "";
var decode = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&#x([0-9a-f]+);/gi, (_, h) => codePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => codePoint(parseInt(d, 10))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
var tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]).trim() : null;
};
var num = (s) => s == null || s === "" || Number.isNaN(Number(s)) ? null : Number(s);
function parseDiaryRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]).filter((it) => tag(it, "letterboxd:filmTitle")).map((it) => ({
    title: tag(it, "letterboxd:filmTitle"),
    year: num(tag(it, "letterboxd:filmYear")),
    rating: num(tag(it, "letterboxd:memberRating")),
    watchedDate: tag(it, "letterboxd:watchedDate"),
    rewatch: tag(it, "letterboxd:rewatch") === "Yes",
    link: tag(it, "link") ?? ""
  }));
}
function parseWatchlist(html) {
  const films = [];
  const seen = /* @__PURE__ */ new Set();
  for (const m of html.matchAll(/<(?:div|li)\b[^>]*data-(?:film-slug|item-slug)="([^"]+)"[^>]*>/g)) {
    const slug = m[1].replace(/^\/film\/|\/$/g, "");
    if (seen.has(slug)) continue;
    seen.add(slug);
    const name = m[0].match(/data-(?:film-name|item-name)="([^"]*)"/)?.[1];
    films.push({ slug, title: decode(name ?? slug.replace(/-/g, " ")) });
  }
  return { films, hasNext: /class="next"/.test(html) };
}
function userOf(account) {
  const name = String(account.config?.username ?? account.identity ?? "").trim();
  if (!USERNAME.test(name)) throw new Error("letterboxd: this account has no valid username");
  return name;
}
async function page(ctx, path) {
  const r = await ctx.fetch({ url: `${ORIGIN}${path}`, headers: HEADERS });
  if (r.status < 200 || r.status >= 300) throw new Error(`letterboxd: ${path} returned ${r.status}`);
  return r.text;
}
var letterboxd = {
  type: "letterboxd",
  icon: LOGO_ICON,
  connect(el, ctx) {
    const field = import_helenite.ui.field(el, { label: "Username", hint: "Your Letterboxd username. Only your public diary and watchlist are read; no password is needed." });
    const input = import_helenite.ui.textInput(field.control, { placeholder: "Username", onInput: () => field.setError(null) });
    import_helenite.ui.button(el, { text: ctx.accountId ? "Save" : "Connect", variant: "primary", onClick: async () => {
      const username = input.value.trim();
      if (!USERNAME.test(username)) return field.setError("Use letters, digits, \u201C-\u201D and \u201C_\u201D only.");
      try {
        await ctx.save({ identity: username, label: `Letterboxd (${username})`, config: { username }, held: ["diary.read", "watchlist.read"] });
      } catch (e) {
        field.setError(e instanceof Error ? e.message : String(e));
      }
    } });
  },
  methods: {
    async diary(account, ctx, args) {
      const entries = parseDiaryRss(await page(ctx, `/${userOf(account)}/rss/`));
      const n = Math.floor(Number(args?.limit));
      return n >= 1 ? entries.slice(0, n) : entries;
    },
    async watchlist(account, ctx, args) {
      const user = userOf(account);
      const max = Math.min(Math.max(Math.floor(Number(args?.maxPages ?? 5)) || 1, 1), 20);
      const films = [];
      for (let p = 1; p <= max; p++) {
        const r = parseWatchlist(await page(ctx, `/${user}/watchlist/page/${p}/`));
        films.push(...r.films);
        if (!r.hasNext) break;
      }
      return films;
    }
  }
};
var LetterboxdAccountsEntry = class extends import_obsidian.Plugin {
  onload() {
    (0, import_obsidian.addIcon)(LOGO_ICON, LOGO_SVG);
    this.register(() => (0, import_obsidian.removeIcon)(LOGO_ICON));
    this.registerAccountType(letterboxd);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  decode,
  letterboxd,
  parseDiaryRss,
  parseWatchlist
});
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2FjY291bnRzLnRzIiwgIi4uL3NyYy9sb2dvLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgYWNjb3VudC10eXBlIGVudHJ5IG9mIHRoZSBzYW1wbGUgcGx1Z2luIChgaGVsZW5pdGUuYWNjb3VudHMubWFpbmApLiBJdCBsb2FkcyBpbiBldmVyeSB3aW5kb3cgd2hpbGUgdGhlIHBsdWdpblxuLy8gaXMgdHVybmVkIG9uIGZvciBhbGwgcHJvamVjdHMuIFRoZSB0eXBlIGlzIGRlY2xhcmVkIGluIG1hbmlmZXN0Lmpzb24gKHRoYXQgaXMgd2hhdCBtYWluIHRydXN0cyk7IHRoaXMgY29kZSBzdXBwbGllcyB0aGUgY29ubmVjdFxuLy8gZm9ybSBhbmQgdGhlIG1ldGhvZHMuIExldHRlcmJveGQncyBwdWJsaWMgUlNTIGFuZCB3YXRjaGxpc3QgcGFnZXMgbmVlZCBubyBzZWNyZXQsIHNvIHRoZSBhY2NvdW50IGhvbGRzIGEgdXNlcm5hbWVcbi8vIGFuZCBub3RoaW5nIGVsc2UuXG5pbXBvcnQgeyBhZGRJY29uLCBQbHVnaW4sIHJlbW92ZUljb24sIHR5cGUgQWNjb3VudFR5cGVEZWYsIHR5cGUgQWNjb3VudFZpZXcsIHR5cGUgQ2FsbENvbnRleHQsIHR5cGUgQ29ubmVjdENvbnRleHQgfSBmcm9tICdvYnNpZGlhbic7XG5pbXBvcnQgeyB1aSB9IGZyb20gJ2hlbGVuaXRlJztcbmltcG9ydCB7IExPR09fSUNPTiwgTE9HT19TVkcgfSBmcm9tICcuL2xvZ28nO1xuXG5jb25zdCBPUklHSU4gPSAnaHR0cHM6Ly9sZXR0ZXJib3hkLmNvbSc7XG5jb25zdCBVU0VSTkFNRSA9IC9eW0EtWmEtejAtOV8tXSskLztcbmNvbnN0IEhFQURFUlMgPSB7IEFjY2VwdDogJ3RleHQvaHRtbCxhcHBsaWNhdGlvbi94bWwnLCAnVXNlci1BZ2VudCc6ICdIZWxlbml0ZS8wLjEgKHBlcnNvbmFsIHByb2plY3QgYXBwKScgfTtcblxuZXhwb3J0IGludGVyZmFjZSBEaWFyeUVudHJ5IHsgdGl0bGU6IHN0cmluZzsgeWVhcjogbnVtYmVyIHwgbnVsbDsgcmF0aW5nOiBudW1iZXIgfCBudWxsOyB3YXRjaGVkRGF0ZTogc3RyaW5nIHwgbnVsbDsgcmV3YXRjaDogYm9vbGVhbjsgbGluazogc3RyaW5nIH1cbmV4cG9ydCBpbnRlcmZhY2UgV2F0Y2hsaXN0RmlsbSB7IHNsdWc6IHN0cmluZzsgdGl0bGU6IHN0cmluZyB9XG5cbmNvbnN0IGNvZGVQb2ludCA9IChuOiBudW1iZXIpID0+IChOdW1iZXIuaXNJbnRlZ2VyKG4pICYmIG4gPiAwICYmIG4gPD0gMHgxMGZmZmYgJiYgIShuID49IDB4ZDgwMCAmJiBuIDw9IDB4ZGZmZikgPyBTdHJpbmcuZnJvbUNvZGVQb2ludChuKSA6ICcnKTtcbi8vIGAmYW1wO2AgZ29lcyBsYXN0IHNvIGAmYW1wO2x0O2AgZGVjb2RlcyB0byBgJmx0O2AsIG5vdCBgPGAuXG5leHBvcnQgY29uc3QgZGVjb2RlID0gKHM6IHN0cmluZykgPT4gcy5yZXBsYWNlKC88IVxcW0NEQVRBXFxbfFxcXVxcXT4vZywgJycpLnJlcGxhY2UoLyYjeChbMC05YS1mXSspOy9naSwgKF8sIGgpID0+IGNvZGVQb2ludChwYXJzZUludChoLCAxNikpKS5yZXBsYWNlKC8mIyhcXGQrKTsvZywgKF8sIGQpID0+IGNvZGVQb2ludChwYXJzZUludChkLCAxMCkpKS5yZXBsYWNlKC8mbHQ7L2csICc8JykucmVwbGFjZSgvJmd0Oy9nLCAnPicpLnJlcGxhY2UoLyZxdW90Oy9nLCAnXCInKS5yZXBsYWNlKC8mYXBvczsvZywgXCInXCIpLnJlcGxhY2UoLyZhbXA7L2csICcmJyk7XG5jb25zdCB0YWcgPSAoeG1sOiBzdHJpbmcsIG5hbWU6IHN0cmluZykgPT4geyBjb25zdCBtID0geG1sLm1hdGNoKG5ldyBSZWdFeHAoYDwke25hbWV9W14+XSo+KFtcXFxcc1xcXFxTXSo/KTwvJHtuYW1lfT5gKSk7IHJldHVybiBtID8gZGVjb2RlKG1bMV0pLnRyaW0oKSA6IG51bGw7IH07XG5jb25zdCBudW0gPSAoczogc3RyaW5nIHwgbnVsbCkgPT4gKHMgPT0gbnVsbCB8fCBzID09PSAnJyB8fCBOdW1iZXIuaXNOYU4oTnVtYmVyKHMpKSA/IG51bGwgOiBOdW1iZXIocykpO1xuXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VEaWFyeVJzcyh4bWw6IHN0cmluZyk6IERpYXJ5RW50cnlbXSB7XG4gIHJldHVybiBbLi4ueG1sLm1hdGNoQWxsKC88aXRlbT4oW1xcc1xcU10qPyk8XFwvaXRlbT4vZyldXG4gICAgLm1hcCgobSkgPT4gbVsxXSlcbiAgICAuZmlsdGVyKChpdCkgPT4gdGFnKGl0LCAnbGV0dGVyYm94ZDpmaWxtVGl0bGUnKSlcbiAgICAubWFwKChpdCkgPT4gKHtcbiAgICAgIHRpdGxlOiB0YWcoaXQsICdsZXR0ZXJib3hkOmZpbG1UaXRsZScpISxcbiAgICAgIHllYXI6IG51bSh0YWcoaXQsICdsZXR0ZXJib3hkOmZpbG1ZZWFyJykpLFxuICAgICAgcmF0aW5nOiBudW0odGFnKGl0LCAnbGV0dGVyYm94ZDptZW1iZXJSYXRpbmcnKSksXG4gICAgICB3YXRjaGVkRGF0ZTogdGFnKGl0LCAnbGV0dGVyYm94ZDp3YXRjaGVkRGF0ZScpLFxuICAgICAgcmV3YXRjaDogdGFnKGl0LCAnbGV0dGVyYm94ZDpyZXdhdGNoJykgPT09ICdZZXMnLFxuICAgICAgbGluazogdGFnKGl0LCAnbGluaycpID8/ICcnLFxuICAgIH0pKTtcbn1cblxuLyoqIFBvc3RlciB0aWxlcyBjYXJyeSBgZGF0YS1maWxtLXNsdWdgIChvbGRlciBtYXJrdXAgYGRhdGEtaXRlbS1zbHVnYCkgYW5kIGEgbmFtZSBhdHRyaWJ1dGUuICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VXYXRjaGxpc3QoaHRtbDogc3RyaW5nKTogeyBmaWxtczogV2F0Y2hsaXN0RmlsbVtdOyBoYXNOZXh0OiBib29sZWFuIH0ge1xuICBjb25zdCBmaWxtczogV2F0Y2hsaXN0RmlsbVtdID0gW107XG4gIGNvbnN0IHNlZW4gPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgZm9yIChjb25zdCBtIG9mIGh0bWwubWF0Y2hBbGwoLzwoPzpkaXZ8bGkpXFxiW14+XSpkYXRhLSg/OmZpbG0tc2x1Z3xpdGVtLXNsdWcpPVwiKFteXCJdKylcIltePl0qPi9nKSkge1xuICAgIGNvbnN0IHNsdWcgPSBtWzFdLnJlcGxhY2UoL15cXC9maWxtXFwvfFxcLyQvZywgJycpO1xuICAgIGlmIChzZWVuLmhhcyhzbHVnKSkgY29udGludWU7XG4gICAgc2Vlbi5hZGQoc2x1Zyk7XG4gICAgY29uc3QgbmFtZSA9IG1bMF0ubWF0Y2goL2RhdGEtKD86ZmlsbS1uYW1lfGl0ZW0tbmFtZSk9XCIoW15cIl0qKVwiLyk/LlsxXTtcbiAgICBmaWxtcy5wdXNoKHsgc2x1ZywgdGl0bGU6IGRlY29kZShuYW1lID8/IHNsdWcucmVwbGFjZSgvLS9nLCAnICcpKSB9KTtcbiAgfVxuICByZXR1cm4geyBmaWxtcywgaGFzTmV4dDogL2NsYXNzPVwibmV4dFwiLy50ZXN0KGh0bWwpIH07XG59XG5cbi8qKiBUaGUgdXNlcm5hbWUgY29tZXMgZnJvbSB0aGUgYWNjb3VudCdzIHNhdmVkIGNvbmZpZywgbmV2ZXIgZnJvbSB0aGUgY2FsbGVyLiAqL1xuZnVuY3Rpb24gdXNlck9mKGFjY291bnQ6IEFjY291bnRWaWV3KTogc3RyaW5nIHtcbiAgY29uc3QgbmFtZSA9IFN0cmluZyhhY2NvdW50LmNvbmZpZz8udXNlcm5hbWUgPz8gYWNjb3VudC5pZGVudGl0eSA/PyAnJykudHJpbSgpO1xuICBpZiAoIVVTRVJOQU1FLnRlc3QobmFtZSkpIHRocm93IG5ldyBFcnJvcignbGV0dGVyYm94ZDogdGhpcyBhY2NvdW50IGhhcyBubyB2YWxpZCB1c2VybmFtZScpO1xuICByZXR1cm4gbmFtZTtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcGFnZShjdHg6IENhbGxDb250ZXh0LCBwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz4ge1xuICBjb25zdCByID0gYXdhaXQgY3R4LmZldGNoKHsgdXJsOiBgJHtPUklHSU59JHtwYXRofWAsIGhlYWRlcnM6IEhFQURFUlMgfSk7XG4gIGlmIChyLnN0YXR1cyA8IDIwMCB8fCByLnN0YXR1cyA+PSAzMDApIHRocm93IG5ldyBFcnJvcihgbGV0dGVyYm94ZDogJHtwYXRofSByZXR1cm5lZCAke3Iuc3RhdHVzfWApO1xuICByZXR1cm4gci50ZXh0O1xufVxuXG5leHBvcnQgY29uc3QgbGV0dGVyYm94ZDogQWNjb3VudFR5cGVEZWYgPSB7XG4gIHR5cGU6ICdsZXR0ZXJib3hkJyxcbiAgaWNvbjogTE9HT19JQ09OLFxuICBjb25uZWN0KGVsOiBIVE1MRWxlbWVudCwgY3R4OiBDb25uZWN0Q29udGV4dCkge1xuICAgIGNvbnN0IGZpZWxkID0gdWkuZmllbGQoZWwsIHsgbGFiZWw6ICdVc2VybmFtZScsIGhpbnQ6ICdZb3VyIExldHRlcmJveGQgdXNlcm5hbWUuIE9ubHkgeW91ciBwdWJsaWMgZGlhcnkgYW5kIHdhdGNobGlzdCBhcmUgcmVhZDsgbm8gcGFzc3dvcmQgaXMgbmVlZGVkLicgfSk7XG4gICAgY29uc3QgaW5wdXQgPSB1aS50ZXh0SW5wdXQoZmllbGQuY29udHJvbCwgeyBwbGFjZWhvbGRlcjogJ1VzZXJuYW1lJywgb25JbnB1dDogKCkgPT4gZmllbGQuc2V0RXJyb3IobnVsbCkgfSk7XG4gICAgdWkuYnV0dG9uKGVsLCB7IHRleHQ6IGN0eC5hY2NvdW50SWQgPyAnU2F2ZScgOiAnQ29ubmVjdCcsIHZhcmlhbnQ6ICdwcmltYXJ5Jywgb25DbGljazogYXN5bmMgKCkgPT4ge1xuICAgICAgY29uc3QgdXNlcm5hbWUgPSBpbnB1dC52YWx1ZS50cmltKCk7XG4gICAgICBpZiAoIVVTRVJOQU1FLnRlc3QodXNlcm5hbWUpKSByZXR1cm4gZmllbGQuc2V0RXJyb3IoJ1VzZSBsZXR0ZXJzLCBkaWdpdHMsIFx1MjAxQy1cdTIwMUQgYW5kIFx1MjAxQ19cdTIwMUQgb25seS4nKTtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGN0eC5zYXZlKHsgaWRlbnRpdHk6IHVzZXJuYW1lLCBsYWJlbDogYExldHRlcmJveGQgKCR7dXNlcm5hbWV9KWAsIGNvbmZpZzogeyB1c2VybmFtZSB9LCBoZWxkOiBbJ2RpYXJ5LnJlYWQnLCAnd2F0Y2hsaXN0LnJlYWQnXSB9KTtcbiAgICAgIH0gY2F0Y2ggKGUpIHtcbiAgICAgICAgZmllbGQuc2V0RXJyb3IoZSBpbnN0YW5jZW9mIEVycm9yID8gZS5tZXNzYWdlIDogU3RyaW5nKGUpKTtcbiAgICAgIH1cbiAgICB9IH0pO1xuICB9LFxuICBtZXRob2RzOiB7XG4gICAgYXN5bmMgZGlhcnkoYWNjb3VudCwgY3R4LCBhcmdzPzogeyBsaW1pdD86IG51bWJlciB9KSB7XG4gICAgICBjb25zdCBlbnRyaWVzID0gcGFyc2VEaWFyeVJzcyhhd2FpdCBwYWdlKGN0eCwgYC8ke3VzZXJPZihhY2NvdW50KX0vcnNzL2ApKTtcbiAgICAgIGNvbnN0IG4gPSBNYXRoLmZsb29yKE51bWJlcihhcmdzPy5saW1pdCkpO1xuICAgICAgcmV0dXJuIG4gPj0gMSA/IGVudHJpZXMuc2xpY2UoMCwgbikgOiBlbnRyaWVzO1xuICAgIH0sXG4gICAgYXN5bmMgd2F0Y2hsaXN0KGFjY291bnQsIGN0eCwgYXJncz86IHsgbWF4UGFnZXM/OiBudW1iZXIgfSkge1xuICAgICAgY29uc3QgdXNlciA9IHVzZXJPZihhY2NvdW50KTtcbiAgICAgIGNvbnN0IG1heCA9IE1hdGgubWluKE1hdGgubWF4KE1hdGguZmxvb3IoTnVtYmVyKGFyZ3M/Lm1heFBhZ2VzID8/IDUpKSB8fCAxLCAxKSwgMjApO1xuICAgICAgY29uc3QgZmlsbXM6IFdhdGNobGlzdEZpbG1bXSA9IFtdO1xuICAgICAgZm9yIChsZXQgcCA9IDE7IHAgPD0gbWF4OyBwKyspIHtcbiAgICAgICAgY29uc3QgciA9IHBhcnNlV2F0Y2hsaXN0KGF3YWl0IHBhZ2UoY3R4LCBgLyR7dXNlcn0vd2F0Y2hsaXN0L3BhZ2UvJHtwfS9gKSk7XG4gICAgICAgIGZpbG1zLnB1c2goLi4uci5maWxtcyk7XG4gICAgICAgIGlmICghci5oYXNOZXh0KSBicmVhaztcbiAgICAgIH1cbiAgICAgIHJldHVybiBmaWxtcztcbiAgICB9LFxuICB9LFxufTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTGV0dGVyYm94ZEFjY291bnRzRW50cnkgZXh0ZW5kcyBQbHVnaW4ge1xuICBvbmxvYWQoKTogdm9pZCB7XG4gICAgYWRkSWNvbihMT0dPX0lDT04sIExPR09fU1ZHKTtcbiAgICB0aGlzLnJlZ2lzdGVyKCgpID0+IHJlbW92ZUljb24oTE9HT19JQ09OKSk7XG4gICAgdGhpcy5yZWdpc3RlckFjY291bnRUeXBlKGxldHRlcmJveGQpO1xuICB9XG59XG4iLCAiLy8gTGV0dGVyYm94ZCBsb2dvIGZyb20gU2ltcGxlIEljb25zIChDQzAgMS4wLCBodHRwczovL3NpbXBsZWljb25zLm9yZykuIERyYXduIGluIHRoZSB0aGVtZSdzIHRleHQgY29sb3VyLCBsaWtlIEhlbGVuaXRlJ3Mgb3RoZXIgaWNvbnMuXG5leHBvcnQgY29uc3QgTE9HT19JQ09OID0gJ2xldHRlcmJveGQtYWNjb3VudC1sb2dvJztcbmV4cG9ydCBjb25zdCBMT0dPX1NWRyA9ICc8c3ZnIHhtbG5zPVwiaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmdcIiB2aWV3Qm94PVwiMCAwIDI0IDI0XCI+PHBhdGggZmlsbD1cImN1cnJlbnRDb2xvclwiIGQ9XCJNOC4yMjQgMTQuMzUyYTQuNDQ3IDQuNDQ3IDAgMCAxLTMuNzc1IDIuMDkyQzEuOTkyIDE2LjQ0NCAwIDE0LjQ1NCAwIDEyczEuOTkyLTQuNDQ0IDQuNDUtNC40NDRjMS41OTIgMCAyLjk4OC44MzYgMy43NzQgMi4wOTItLjQyNy42ODItLjY3MyAxLjQ4OC0uNjczIDIuMzUycy4yNDYgMS42Ny42NzMgMi4zNTJ6TTE1LjEwMSAxMmMwLS44NjQuMjQ3LTEuNjcuNjc0LTIuMzUyLS43ODYtMS4yNTYtMi4xODMtMi4wOTItMy43NzUtMi4wOTJzLTIuOTg5LjgzNi0zLjc3NSAyLjA5MmMuNDI3LjY4Mi42NzQgMS40ODguNjc0IDIuMzUycy0uMjQ3IDEuNjctLjY3NCAyLjM1MmMuNzg2IDEuMjU2IDIuMTgzIDIuMDkyIDMuNzc1IDIuMDkyczIuOTg5LS44MzYgMy43NzUtMi4wOTJBNC40MiA0LjQyIDAgMCAxIDE1LjEgMTJ6bTQuNDUtNC40NDRhNC40NDcgNC40NDcgMCAwIDAtMy43NzUgMi4wOTJjLjQyNy42ODIuNjczIDEuNDg4LjY3MyAyLjM1MnMtLjI0NiAxLjY3LS42NzMgMi4zNTJhNC40NDcgNC40NDcgMCAwIDAgMy43NzUgMi4wOTJDMjIuMDA4IDE2LjQ0NCAyNCAxNC40NTQgMjQgMTJzLTEuOTkyLTQuNDQ0LTQuNDUtNC40NDR6XCIvPjwvc3ZnPic7XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBSUEsc0JBQTBIO0FBQzFILHNCQUFtQjs7O0FDSlosSUFBTSxZQUFZO0FBQ2xCLElBQU0sV0FBVzs7O0FETXhCLElBQU0sU0FBUztBQUNmLElBQU0sV0FBVztBQUNqQixJQUFNLFVBQVUsRUFBRSxRQUFRLDZCQUE2QixjQUFjLHNDQUFzQztBQUszRyxJQUFNLFlBQVksQ0FBQyxNQUFlLE9BQU8sVUFBVSxDQUFDLEtBQUssSUFBSSxLQUFLLEtBQUssV0FBWSxFQUFFLEtBQUssU0FBVSxLQUFLLFNBQVUsT0FBTyxjQUFjLENBQUMsSUFBSTtBQUV0SSxJQUFNLFNBQVMsQ0FBQyxNQUFjLEVBQUUsUUFBUSxzQkFBc0IsRUFBRSxFQUFFLFFBQVEscUJBQXFCLENBQUMsR0FBRyxNQUFNLFVBQVUsU0FBUyxHQUFHLEVBQUUsQ0FBQyxDQUFDLEVBQUUsUUFBUSxhQUFhLENBQUMsR0FBRyxNQUFNLFVBQVUsU0FBUyxHQUFHLEVBQUUsQ0FBQyxDQUFDLEVBQUUsUUFBUSxTQUFTLEdBQUcsRUFBRSxRQUFRLFNBQVMsR0FBRyxFQUFFLFFBQVEsV0FBVyxHQUFHLEVBQUUsUUFBUSxXQUFXLEdBQUcsRUFBRSxRQUFRLFVBQVUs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
