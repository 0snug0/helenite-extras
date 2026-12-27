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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2FjY291bnRzLnRzIiwgIi4uL3NyYy9sb2dvLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgYWNjb3VudC10eXBlIGVudHJ5IG9mIHRoZSBzYW1wbGUgcGx1Z2luIChgaGVsZW5pdGUuYWNjb3VudHMubWFpbmApLiBJdCBsb2FkcyBpbiBldmVyeSB3aW5kb3cgd2hpbGUgdGhlIHBsdWdpblxuLy8gaXMgZW5hYmxlZCBpbiBIb21lLiBUaGUgdHlwZSBpcyBkZWNsYXJlZCBpbiBtYW5pZmVzdC5qc29uICh0aGF0IGlzIHdoYXQgbWFpbiB0cnVzdHMpOyB0aGlzIGNvZGUgc3VwcGxpZXMgdGhlIGNvbm5lY3Rcbi8vIGZvcm0gYW5kIHRoZSBtZXRob2RzLiBMZXR0ZXJib3hkJ3MgcHVibGljIFJTUyBhbmQgd2F0Y2hsaXN0IHBhZ2VzIG5lZWQgbm8gc2VjcmV0LCBzbyB0aGUgYWNjb3VudCBob2xkcyBhIHVzZXJuYW1lXG4vLyBhbmQgbm90aGluZyBlbHNlLlxuaW1wb3J0IHsgYWRkSWNvbiwgUGx1Z2luLCByZW1vdmVJY29uLCB0eXBlIEFjY291bnRUeXBlRGVmLCB0eXBlIEFjY291bnRWaWV3LCB0eXBlIENhbGxDb250ZXh0LCB0eXBlIENvbm5lY3RDb250ZXh0IH0gZnJvbSAnb2JzaWRpYW4nO1xuaW1wb3J0IHsgdWkgfSBmcm9tICdoZWxlbml0ZSc7XG5pbXBvcnQgeyBMT0dPX0lDT04sIExPR09fU1ZHIH0gZnJvbSAnLi9sb2dvJztcblxuY29uc3QgT1JJR0lOID0gJ2h0dHBzOi8vbGV0dGVyYm94ZC5jb20nO1xuY29uc3QgVVNFUk5BTUUgPSAvXltBLVphLXowLTlfLV0rJC87XG5jb25zdCBIRUFERVJTID0geyBBY2NlcHQ6ICd0ZXh0L2h0bWwsYXBwbGljYXRpb24veG1sJywgJ1VzZXItQWdlbnQnOiAnSGVsZW5pdGUvMC4xIChwZXJzb25hbCBwcm9qZWN0IGFwcCknIH07XG5cbmV4cG9ydCBpbnRlcmZhY2UgRGlhcnlFbnRyeSB7IHRpdGxlOiBzdHJpbmc7IHllYXI6IG51bWJlciB8IG51bGw7IHJhdGluZzogbnVtYmVyIHwgbnVsbDsgd2F0Y2hlZERhdGU6IHN0cmluZyB8IG51bGw7IHJld2F0Y2g6IGJvb2xlYW47IGxpbms6IHN0cmluZyB9XG5leHBvcnQgaW50ZXJmYWNlIFdhdGNobGlzdEZpbG0geyBzbHVnOiBzdHJpbmc7IHRpdGxlOiBzdHJpbmcgfVxuXG5jb25zdCBjb2RlUG9pbnQgPSAobjogbnVtYmVyKSA9PiAoTnVtYmVyLmlzSW50ZWdlcihuKSAmJiBuID4gMCAmJiBuIDw9IDB4MTBmZmZmICYmICEobiA+PSAweGQ4MDAgJiYgbiA8PSAweGRmZmYpID8gU3RyaW5nLmZyb21Db2RlUG9pbnQobikgOiAnJyk7XG4vLyBgJmFtcDtgIGdvZXMgbGFzdCBzbyBgJmFtcDtsdDtgIGRlY29kZXMgdG8gYCZsdDtgLCBub3QgYDxgLlxuZXhwb3J0IGNvbnN0IGRlY29kZSA9IChzOiBzdHJpbmcpID0+IHMucmVwbGFjZSgvPCFcXFtDREFUQVxcW3xcXF1cXF0+L2csICcnKS5yZXBsYWNlKC8mI3goWzAtOWEtZl0rKTsvZ2ksIChfLCBoKSA9PiBjb2RlUG9pbnQocGFyc2VJbnQoaCwgMTYpKSkucmVwbGFjZSgvJiMoXFxkKyk7L2csIChfLCBkKSA9PiBjb2RlUG9pbnQocGFyc2VJbnQoZCwgMTApKSkucmVwbGFjZSgvJmx0Oy9nLCAnPCcpLnJlcGxhY2UoLyZndDsvZywgJz4nKS5yZXBsYWNlKC8mcXVvdDsvZywgJ1wiJykucmVwbGFjZSgvJmFwb3M7L2csIFwiJ1wiKS5yZXBsYWNlKC8mYW1wOy9nLCAnJicpO1xuY29uc3QgdGFnID0gKHhtbDogc3RyaW5nLCBuYW1lOiBzdHJpbmcpID0+IHsgY29uc3QgbSA9IHhtbC5tYXRjaChuZXcgUmVnRXhwKGA8JHtuYW1lfVtePl0qPihbXFxcXHNcXFxcU10qPyk8LyR7bmFtZX0+YCkpOyByZXR1cm4gbSA/IGRlY29kZShtWzFdKS50cmltKCkgOiBudWxsOyB9O1xuY29uc3QgbnVtID0gKHM6IHN0cmluZyB8IG51bGwpID0+IChzID09IG51bGwgfHwgcyA9PT0gJycgfHwgTnVtYmVyLmlzTmFOKE51bWJlcihzKSkgPyBudWxsIDogTnVtYmVyKHMpKTtcblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRGlhcnlSc3MoeG1sOiBzdHJpbmcpOiBEaWFyeUVudHJ5W10ge1xuICByZXR1cm4gWy4uLnhtbC5tYXRjaEFsbCgvPGl0ZW0+KFtcXHNcXFNdKj8pPFxcL2l0ZW0+L2cpXVxuICAgIC5tYXAoKG0pID0+IG1bMV0pXG4gICAgLmZpbHRlcigoaXQpID0+IHRhZyhpdCwgJ2xldHRlcmJveGQ6ZmlsbVRpdGxlJykpXG4gICAgLm1hcCgoaXQpID0+ICh7XG4gICAgICB0aXRsZTogdGFnKGl0LCAnbGV0dGVyYm94ZDpmaWxtVGl0bGUnKSEsXG4gICAgICB5ZWFyOiBudW0odGFnKGl0LCAnbGV0dGVyYm94ZDpmaWxtWWVhcicpKSxcbiAgICAgIHJhdGluZzogbnVtKHRhZyhpdCwgJ2xldHRlcmJveGQ6bWVtYmVyUmF0aW5nJykpLFxuICAgICAgd2F0Y2hlZERhdGU6IHRhZyhpdCwgJ2xldHRlcmJveGQ6d2F0Y2hlZERhdGUnKSxcbiAgICAgIHJld2F0Y2g6IHRhZyhpdCwgJ2xldHRlcmJveGQ6cmV3YXRjaCcpID09PSAnWWVzJyxcbiAgICAgIGxpbms6IHRhZyhpdCwgJ2xpbmsnKSA/PyAnJyxcbiAgICB9KSk7XG59XG5cbi8qKiBQb3N0ZXIgdGlsZXMgY2FycnkgYGRhdGEtZmlsbS1zbHVnYCAob2xkZXIgbWFya3VwIGBkYXRhLWl0ZW0tc2x1Z2ApIGFuZCBhIG5hbWUgYXR0cmlidXRlLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlV2F0Y2hsaXN0KGh0bWw6IHN0cmluZyk6IHsgZmlsbXM6IFdhdGNobGlzdEZpbG1bXTsgaGFzTmV4dDogYm9vbGVhbiB9IHtcbiAgY29uc3QgZmlsbXM6IFdhdGNobGlzdEZpbG1bXSA9IFtdO1xuICBjb25zdCBzZWVuID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGZvciAoY29uc3QgbSBvZiBodG1sLm1hdGNoQWxsKC88KD86ZGl2fGxpKVxcYltePl0qZGF0YS0oPzpmaWxtLXNsdWd8aXRlbS1zbHVnKT1cIihbXlwiXSspXCJbXj5dKj4vZykpIHtcbiAgICBjb25zdCBzbHVnID0gbVsxXS5yZXBsYWNlKC9eXFwvZmlsbVxcL3xcXC8kL2csICcnKTtcbiAgICBpZiAoc2Vlbi5oYXMoc2x1ZykpIGNvbnRpbnVlO1xuICAgIHNlZW4uYWRkKHNsdWcpO1xuICAgIGNvbnN0IG5hbWUgPSBtWzBdLm1hdGNoKC9kYXRhLSg/OmZpbG0tbmFtZXxpdGVtLW5hbWUpPVwiKFteXCJdKilcIi8pPy5bMV07XG4gICAgZmlsbXMucHVzaCh7IHNsdWcsIHRpdGxlOiBkZWNvZGUobmFtZSA/PyBzbHVnLnJlcGxhY2UoLy0vZywgJyAnKSkgfSk7XG4gIH1cbiAgcmV0dXJuIHsgZmlsbXMsIGhhc05leHQ6IC9jbGFzcz1cIm5leHRcIi8udGVzdChodG1sKSB9O1xufVxuXG4vKiogVGhlIHVzZXJuYW1lIGNvbWVzIGZyb20gdGhlIGFjY291bnQncyBzYXZlZCBjb25maWcsIG5ldmVyIGZyb20gdGhlIGNhbGxlci4gKi9cbmZ1bmN0aW9uIHVzZXJPZihhY2NvdW50OiBBY2NvdW50Vmlldyk6IHN0cmluZyB7XG4gIGNvbnN0IG5hbWUgPSBTdHJpbmcoYWNjb3VudC5jb25maWc/LnVzZXJuYW1lID8/IGFjY291bnQuaWRlbnRpdHkgPz8gJycpLnRyaW0oKTtcbiAgaWYgKCFVU0VSTkFNRS50ZXN0KG5hbWUpKSB0aHJvdyBuZXcgRXJyb3IoJ2xldHRlcmJveGQ6IHRoaXMgYWNjb3VudCBoYXMgbm8gdmFsaWQgdXNlcm5hbWUnKTtcbiAgcmV0dXJuIG5hbWU7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBhZ2UoY3R4OiBDYWxsQ29udGV4dCwgcGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgY29uc3QgciA9IGF3YWl0IGN0eC5mZXRjaCh7IHVybDogYCR7T1JJR0lOfSR7cGF0aH1gLCBoZWFkZXJzOiBIRUFERVJTIH0pO1xuICBpZiAoci5zdGF0dXMgPCAyMDAgfHwgci5zdGF0dXMgPj0gMzAwKSB0aHJvdyBuZXcgRXJyb3IoYGxldHRlcmJveGQ6ICR7cGF0aH0gcmV0dXJuZWQgJHtyLnN0YXR1c31gKTtcbiAgcmV0dXJuIHIudGV4dDtcbn1cblxuZXhwb3J0IGNvbnN0IGxldHRlcmJveGQ6IEFjY291bnRUeXBlRGVmID0ge1xuICB0eXBlOiAnbGV0dGVyYm94ZCcsXG4gIGljb246IExPR09fSUNPTixcbiAgY29ubmVjdChlbDogSFRNTEVsZW1lbnQsIGN0eDogQ29ubmVjdENvbnRleHQpIHtcbiAgICBjb25zdCBmaWVsZCA9IHVpLmZpZWxkKGVsLCB7IGxhYmVsOiAnVXNlcm5hbWUnLCBoaW50OiAnWW91ciBMZXR0ZXJib3hkIHVzZXJuYW1lLiBPbmx5IHlvdXIgcHVibGljIGRpYXJ5IGFuZCB3YXRjaGxpc3QgYXJlIHJlYWQ7IG5vIHBhc3N3b3JkIGlzIG5lZWRlZC4nIH0pO1xuICAgIGNvbnN0IGlucHV0ID0gdWkudGV4dElucHV0KGZpZWxkLmNvbnRyb2wsIHsgcGxhY2Vob2xkZXI6ICdVc2VybmFtZScsIG9uSW5wdXQ6ICgpID0+IGZpZWxkLnNldEVycm9yKG51bGwpIH0pO1xuICAgIHVpLmJ1dHRvbihlbCwgeyB0ZXh0OiBjdHguYWNjb3VudElkID8gJ1NhdmUnIDogJ0Nvbm5lY3QnLCB2YXJpYW50OiAncHJpbWFyeScsIG9uQ2xpY2s6IGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IHVzZXJuYW1lID0gaW5wdXQudmFsdWUudHJpbSgpO1xuICAgICAgaWYgKCFVU0VSTkFNRS50ZXN0KHVzZXJuYW1lKSkgcmV0dXJuIGZpZWxkLnNldEVycm9yKCdVc2UgbGV0dGVycywgZGlnaXRzLCBcdTIwMUMtXHUyMDFEIGFuZCBcdTIwMUNfXHUyMDFEIG9ubHkuJyk7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBjdHguc2F2ZSh7IGlkZW50aXR5OiB1c2VybmFtZSwgbGFiZWw6IGBMZXR0ZXJib3hkICgke3VzZXJuYW1lfSlgLCBjb25maWc6IHsgdXNlcm5hbWUgfSwgaGVsZDogWydkaWFyeS5yZWFkJywgJ3dhdGNobGlzdC5yZWFkJ10gfSk7XG4gICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgIGZpZWxkLnNldEVycm9yKGUgaW5zdGFuY2VvZiBFcnJvciA/IGUubWVzc2FnZSA6IFN0cmluZyhlKSk7XG4gICAgICB9XG4gICAgfSB9KTtcbiAgfSxcbiAgbWV0aG9kczoge1xuICAgIGFzeW5jIGRpYXJ5KGFjY291bnQsIGN0eCwgYXJncz86IHsgbGltaXQ/OiBudW1iZXIgfSkge1xuICAgICAgY29uc3QgZW50cmllcyA9IHBhcnNlRGlhcnlSc3MoYXdhaXQgcGFnZShjdHgsIGAvJHt1c2VyT2YoYWNjb3VudCl9L3Jzcy9gKSk7XG4gICAgICBjb25zdCBuID0gTWF0aC5mbG9vcihOdW1iZXIoYXJncz8ubGltaXQpKTtcbiAgICAgIHJldHVybiBuID49IDEgPyBlbnRyaWVzLnNsaWNlKDAsIG4pIDogZW50cmllcztcbiAgICB9LFxuICAgIGFzeW5jIHdhdGNobGlzdChhY2NvdW50LCBjdHgsIGFyZ3M/OiB7IG1heFBhZ2VzPzogbnVtYmVyIH0pIHtcbiAgICAgIGNvbnN0IHVzZXIgPSB1c2VyT2YoYWNjb3VudCk7XG4gICAgICBjb25zdCBtYXggPSBNYXRoLm1pbihNYXRoLm1heChNYXRoLmZsb29yKE51bWJlcihhcmdzPy5tYXhQYWdlcyA/PyA1KSkgfHwgMSwgMSksIDIwKTtcbiAgICAgIGNvbnN0IGZpbG1zOiBXYXRjaGxpc3RGaWxtW10gPSBbXTtcbiAgICAgIGZvciAobGV0IHAgPSAxOyBwIDw9IG1heDsgcCsrKSB7XG4gICAgICAgIGNvbnN0IHIgPSBwYXJzZVdhdGNobGlzdChhd2FpdCBwYWdlKGN0eCwgYC8ke3VzZXJ9L3dhdGNobGlzdC9wYWdlLyR7cH0vYCkpO1xuICAgICAgICBmaWxtcy5wdXNoKC4uLnIuZmlsbXMpO1xuICAgICAgICBpZiAoIXIuaGFzTmV4dCkgYnJlYWs7XG4gICAgICB9XG4gICAgICByZXR1cm4gZmlsbXM7XG4gICAgfSxcbiAgfSxcbn07XG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIExldHRlcmJveGRBY2NvdW50c0VudHJ5IGV4dGVuZHMgUGx1Z2luIHtcbiAgb25sb2FkKCk6IHZvaWQge1xuICAgIGFkZEljb24oTE9HT19JQ09OLCBMT0dPX1NWRyk7XG4gICAgdGhpcy5yZWdpc3RlcigoKSA9PiByZW1vdmVJY29uKExPR09fSUNPTikpO1xuICAgIHRoaXMucmVnaXN0ZXJBY2NvdW50VHlwZShsZXR0ZXJib3hkKTtcbiAgfVxufVxuIiwgIi8vIExldHRlcmJveGQgbG9nbyBmcm9tIFNpbXBsZSBJY29ucyAoQ0MwIDEuMCwgaHR0cHM6Ly9zaW1wbGVpY29ucy5vcmcpLiBEcmF3biBpbiB0aGUgdGhlbWUncyB0ZXh0IGNvbG91ciwgbGlrZSBIZWxlbml0ZSdzIG90aGVyIGljb25zLlxuZXhwb3J0IGNvbnN0IExPR09fSUNPTiA9ICdsZXR0ZXJib3hkLWFjY291bnQtbG9nbyc7XG5leHBvcnQgY29uc3QgTE9HT19TVkcgPSAnPHN2ZyB4bWxucz1cImh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnXCIgdmlld0JveD1cIjAgMCAyNCAyNFwiPjxwYXRoIGZpbGw9XCJjdXJyZW50Q29sb3JcIiBkPVwiTTguMjI0IDE0LjM1MmE0LjQ0NyA0LjQ0NyAwIDAgMS0zLjc3NSAyLjA5MkMxLjk5MiAxNi40NDQgMCAxNC40NTQgMCAxMnMxLjk5Mi00LjQ0NCA0LjQ1LTQuNDQ0YzEuNTkyIDAgMi45ODguODM2IDMuNzc0IDIuMDkyLS40MjcuNjgyLS42NzMgMS40ODgtLjY3MyAyLjM1MnMuMjQ2IDEuNjcuNjczIDIuMzUyek0xNS4xMDEgMTJjMC0uODY0LjI0Ny0xLjY3LjY3NC0yLjM1Mi0uNzg2LTEuMjU2LTIuMTgzLTIuMDkyLTMuNzc1LTIuMDkycy0yLjk4OS44MzYtMy43NzUgMi4wOTJjLjQyNy42ODIuNjc0IDEuNDg4LjY3NCAyLjM1MnMtLjI0NyAxLjY3LS42NzQgMi4zNTJjLjc4NiAxLjI1NiAyLjE4MyAyLjA5MiAzLjc3NSAyLjA5MnMyLjk4OS0uODM2IDMuNzc1LTIuMDkyQTQuNDIgNC40MiAwIDAgMSAxNS4xIDEyem00LjQ1LTQuNDQ0YTQuNDQ3IDQuNDQ3IDAgMCAwLTMuNzc1IDIuMDkyYy40MjcuNjgyLjY3MyAxLjQ4OC42NzMgMi4zNTJzLS4yNDYgMS42Ny0uNjczIDIuMzUyYTQuNDQ3IDQuNDQ3IDAgMCAwIDMuNzc1IDIuMDkyQzIyLjAwOCAxNi40NDQgMjQgMTQuNDU0IDI0IDEycy0xLjk5Mi00LjQ0NC00LjQ1LTQuNDQ0elwiLz48L3N2Zz4nO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUlBLHNCQUEwSDtBQUMxSCxzQkFBbUI7OztBQ0paLElBQU0sWUFBWTtBQUNsQixJQUFNLFdBQVc7OztBRE14QixJQUFNLFNBQVM7QUFDZixJQUFNLFdBQVc7QUFDakIsSUFBTSxVQUFVLEVBQUUsUUFBUSw2QkFBNkIsY0FBYyxzQ0FBc0M7QUFLM0csSUFBTSxZQUFZLENBQUMsTUFBZSxPQUFPLFVBQVUsQ0FBQyxLQUFLLElBQUksS0FBSyxLQUFLLFdBQVksRUFBRSxLQUFLLFNBQVUsS0FBSyxTQUFVLE9BQU8sY0FBYyxDQUFDLElBQUk7QUFFdEksSUFBTSxTQUFTLENBQUMsTUFBYyxFQUFFLFFBQVEsc0JBQXNCLEVBQUUsRUFBRSxRQUFRLHFCQUFxQixDQUFDLEdBQUcsTUFBTSxVQUFVLFNBQVMsR0FBRyxFQUFFLENBQUMsQ0FBQyxFQUFFLFFBQVEsYUFBYSxDQUFDLEdBQUcsTUFBTSxVQUFVLFNBQVMsR0FBRyxFQUFFLENBQUMsQ0FBQyxFQUFFLFFBQVEsU0FBUyxHQUFHLEVBQUUsUUFBUSxTQUFTLEdBQUcsRUFBRSxRQUFRLFdBQVcsR0FBRyxFQUFFLFFBQVEsV0FBVyxHQUFHLEVBQUUsUUFBUSxVQUFVLEdBQUc7QUFDeFQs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
