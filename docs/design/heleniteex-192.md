# Bases

Tables and boards you can edit, over your notes or over a cheap online database of your own. **To approve it, move its ticket to Up next.**

## Why

You asked for "bases with a backend, like Cloudflare or Supabase, cheap and easy storage".

Bases is on the list of what Helenite lacks (`docs/site/help/obsidian.mdx`), and "there is no table or database view over the properties of many notes" (`docs/site/write/properties.mdx`, Limits). Obsidian's own Bases work only on notes. That is right for 50 books and wrong for 5,000 log lines, and the rows stay on one computer unless you sync the whole folder.

## What changes

- A **base** is a file in your project that opens as a table or a board. Sort, filter, pick columns, and edit in the cell.
- When you make one, you choose where its rows live: in **notes**, or **online**.
- An online base shows the same rows on each computer where the project and your token are.
- A CSV can be brought in and saved out, so your rows are never locked in.

```mockup
title: A base kept online (click a cell to edit, a heading to sort)
width: 680
height: 460
<style>
.bs{display:flex;flex-direction:column;height:432px}.bs .hel-toolbar{flex-wrap:nowrap;padding:var(--size-4-2) 0}.sp{flex:1}.name{font-weight:var(--font-semibold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.on{display:inline-flex;color:var(--text-muted)}.on svg{width:var(--icon-s);height:var(--icon-s)}
.body{flex:1;min-height:0;overflow:auto}.bs td[contenteditable]:focus{outline:2px solid var(--interactive-accent);outline-offset:-2px}.bs table{width:100%;table-layout:fixed}.bs td,.bs th{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bs .num{text-align:end;font-variant-numeric:tabular-nums}
.lanes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--size-4-3)}.lanes h5{margin:0 0 var(--size-4-2);font-size:var(--font-ui-small);color:var(--text-muted)}.lanes .hel-card{margin-bottom:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);font-size:var(--font-ui-small)}.lanes small{color:var(--text-muted);display:block}
.ft{display:flex;gap:var(--size-4-3);padding-top:var(--size-4-2);border-top:1px solid var(--background-modifier-border);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap}.find{padding-bottom:var(--size-4-2)}.find input{width:100%}
</style><div class="bs"><div class="hel-toolbar" role="toolbar" aria-label="Places"><span class="name">Places in Japan</span><span class="on" role="img" aria-label="Kept online in Cloudflare. All changes saved." title="Kept online in Cloudflare. All changes saved."><svg class="svg-icon lucide-cloud-check" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 15-5.5 5.5L9 18"/><path d="M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327"/></svg></span><span class="sp"></span>
<div class="hel-segmented" role="group" aria-label="View"><button class="hel-segment is-icon" id="vt" aria-pressed="true" aria-label="Table" title="Table"><span class="hel-segment-icon"><svg class="svg-icon lucide-table-2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18"/><path d="M9 3v18"/><rect x="3" y="3" width="18" height="18" rx="2"/></svg></span></button><button class="hel-segment is-icon" id="vb" aria-pressed="false" aria-label="Board" title="Board"><span class="hel-segment-icon"><svg class="svg-icon lucide-square-kanban" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/></svg></span></button></div>
<button class="hel-button clickable-icon is-icon" aria-label="Filter" title="Filter" id="flt" aria-pressed="false"><span class="hel-button-icon"><svg class="svg-icon lucide-list-filter" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20"/><path d="M6 12h12"/><path d="M9 19h6"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Columns" title="Columns" ><span class="hel-button-icon"><svg class="svg-icon lucide-columns-3" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="More" title="More" ><span class="hel-button-icon"><svg class="svg-icon lucide-ellipsis" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Add a row" title="Add a row" id="add"><span class="hel-button-icon"><svg class="svg-icon lucide-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></span></button></div>
<div class="find" id="find" hidden><input class="hel-input" type="search" placeholder="Filter by any word" id="q" aria-label="Filter"></div>
<div class="body" id="out"></div><div class="ft"><span id="n"></span><span title="Saved 2 minutes ago">Saved</span></div></div>
<script>
const R=[["Ueno stationery shop","Tokyo","Shopping","Want to go",1200],["Fushimi Inari at dawn","Kyoto","Sight","Booked",0],["Okonomiyaki by the river","Osaka","Food","Want to go",1800],["Ghibli Museum","Tokyo","Sight","Booked",1000],["Nishiki Market","Kyoto","Food","Been",2400],["Day trip to Nara","Nara","Sight","Want to go",720],["Coffee in Shimokitazawa with the very long name on the sign","Tokyo","Food","Been",650]],S={'Want to go':'default','Booked':'accent','Been':'success'},nar=false;let view='t',by=-1,up=1;
const mk=(t,p,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;p&&p.append(e);return e};
const badge=(p,s)=>mk('span',p,'hel-badge is-'+S[s],s);
function draw(){const w=q.value.toLowerCase(),L=R.filter(r=>r.join(' ').toLowerCase().includes(w));if(by>=0)L.sort((a,b)=>(a[by]>b[by]?1:-1)*up);out.innerHTML='';n.textContent=L.length+' of '+R.length+' rows';
 vt.setAttribute('aria-pressed',view==='t');vb.setAttribute('aria-pressed',view==='b');
 if(view==='b'){const g=mk('div',out,'lanes');for(const s in S){const l=mk('div',g);mk('h5',l,'',s);L.filter(r=>r[3]===s).forEach(r=>{const c=mk('div',l,'hel-card');c.append(r[0]);mk('small',c,'',r[1]+' · '+r[2])})}return}
 const C=nar?[[0,'Name','56%'],[3,'Status','44%']]:[[0,'Name','36%'],[1,'City','15%'],[2,'Kind','15%'],[3,'Status','19%'],[4,'Yen','15%']];
 const t=mk('table',out,'hel-table'),h=mk('tr',mk('thead',t)),b=mk('tbody',t);C.forEach(([i,x,wd])=>{const th=mk('th',h,i===4?'num':'');th.style.width=wd;const k=mk('button',th,'hel-table-sort');mk('span',k,'hel-table-sort-label',x+(by===i?(up>0?' ↑':' ↓'):''));k.onclick=()=>{up=by===i?-up:1;by=i;draw()}});
 L.forEach(r=>{const tr=mk('tr',b,'hel-table-row');C.forEach(([i])=>{const td=mk('td',tr,i===4?'num':'');if(i===3)badge(td,r[3]);else{td.textContent=i===4?r[4].toLocaleString('en'):r[i];td.title=td.textContent;td.contentEditable='plaintext-only';td.onblur=()=>{r[i]=i===4?+td.textContent.replace(/\D/g,''):td.textContent}}})})}
vt.onclick=()=>{view='t';draw()};vb.onclick=()=>{view='b';draw()};flt.onclick=()=>{find.hidden=!find.hidden;flt.classList.toggle('is-active',!find.hidden);if(!find.hidden)q.focus()};q.oninput=draw;
add.onclick=()=>{R.unshift(['New place','','','Want to go',0]);view='t';by=-1;draw()};draw();
</script>
```

Click a cell to edit it, then try the board, the filter and **+**. The cloud by the name says where the rows are.

```mockup
title: In a side panel
width: 380
height: 440
<style>
.bs{display:flex;flex-direction:column;height:412px}.bs .hel-toolbar{flex-wrap:nowrap;padding:var(--size-4-2) 0}.sp{flex:1}.name{font-weight:var(--font-semibold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.on{display:inline-flex;color:var(--text-muted)}.on svg{width:var(--icon-s);height:var(--icon-s)}
.body{flex:1;min-height:0;overflow:auto}.bs td[contenteditable]:focus{outline:2px solid var(--interactive-accent);outline-offset:-2px}.bs table{width:100%;table-layout:fixed}.bs td,.bs th{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bs .num{text-align:end;font-variant-numeric:tabular-nums}
.lanes{display:grid;grid-template-columns:repeat(3,minmax(200px,1fr));gap:var(--size-4-3)}.lanes h5{margin:0 0 var(--size-4-2);font-size:var(--font-ui-small);color:var(--text-muted)}.lanes .hel-card{margin-bottom:var(--size-4-2);padding:var(--size-4-2) var(--size-4-3);font-size:var(--font-ui-small)}.lanes small{color:var(--text-muted);display:block}
.ft{display:flex;gap:var(--size-4-3);padding-top:var(--size-4-2);border-top:1px solid var(--background-modifier-border);color:var(--text-muted);font-size:var(--font-ui-small);white-space:nowrap}.find{padding-bottom:var(--size-4-2)}.find input{width:100%}
</style><div class="bs"><div class="hel-toolbar" role="toolbar" aria-label="Places"><span class="name">Places in Japan</span><span class="on" role="img" aria-label="Kept online in Cloudflare. All changes saved." title="Kept online in Cloudflare. All changes saved."><svg class="svg-icon lucide-cloud-check" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 15-5.5 5.5L9 18"/><path d="M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327"/></svg></span><span class="sp"></span>
<div class="hel-segmented" role="group" aria-label="View"><button class="hel-segment is-icon" id="vt" aria-pressed="true" aria-label="Table" title="Table"><span class="hel-segment-icon"><svg class="svg-icon lucide-table-2" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18"/><path d="M9 3v18"/><rect x="3" y="3" width="18" height="18" rx="2"/></svg></span></button><button class="hel-segment is-icon" id="vb" aria-pressed="false" aria-label="Board" title="Board"><span class="hel-segment-icon"><svg class="svg-icon lucide-square-kanban" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/></svg></span></button></div>
<button class="hel-button clickable-icon is-icon" aria-label="Filter" title="Filter" id="flt" aria-pressed="false"><span class="hel-button-icon"><svg class="svg-icon lucide-list-filter" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20"/><path d="M6 12h12"/><path d="M9 19h6"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="More" title="More" ><span class="hel-button-icon"><svg class="svg-icon lucide-ellipsis" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Add a row" title="Add a row" id="add"><span class="hel-button-icon"><svg class="svg-icon lucide-plus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg></span></button></div>
<div class="find" id="find" hidden><input class="hel-input" type="search" placeholder="Filter by any word" id="q" aria-label="Filter"></div>
<div class="body" id="out"></div><div class="ft"><span id="n"></span><span title="Saved 2 minutes ago">Saved</span></div></div>
<script>
const R=[["Ueno stationery shop","Tokyo","Shopping","Want to go",1200],["Fushimi Inari at dawn","Kyoto","Sight","Booked",0],["Okonomiyaki by the river","Osaka","Food","Want to go",1800],["Ghibli Museum","Tokyo","Sight","Booked",1000],["Nishiki Market","Kyoto","Food","Been",2400],["Day trip to Nara","Nara","Sight","Want to go",720],["Coffee in Shimokitazawa with the very long name on the sign","Tokyo","Food","Been",650]],S={'Want to go':'default','Booked':'accent','Been':'success'},nar=true;let view='t',by=-1,up=1;
const mk=(t,p,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;p&&p.append(e);return e};
const badge=(p,s)=>mk('span',p,'hel-badge is-'+S[s],s);
function draw(){const w=q.value.toLowerCase(),L=R.filter(r=>r.join(' ').toLowerCase().includes(w));if(by>=0)L.sort((a,b)=>(a[by]>b[by]?1:-1)*up);out.innerHTML='';n.textContent=L.length+' of '+R.length+' rows';
 vt.setAttribute('aria-pressed',view==='t');vb.setAttribute('aria-pressed',view==='b');
 if(view==='b'){const g=mk('div',out,'lanes');for(const s in S){const l=mk('div',g);mk('h5',l,'',s);L.filter(r=>r[3]===s).forEach(r=>{const c=mk('div',l,'hel-card');c.append(r[0]);mk('small',c,'',r[1]+' · '+r[2])})}return}
 const C=nar?[[0,'Name','56%'],[3,'Status','44%']]:[[0,'Name','36%'],[1,'City','15%'],[2,'Kind','15%'],[3,'Status','19%'],[4,'Yen','15%']];
 const t=mk('table',out,'hel-table'),h=mk('tr',mk('thead',t)),b=mk('tbody',t);C.forEach(([i,x,wd])=>{const th=mk('th',h,i===4?'num':'');th.style.width=wd;const k=mk('button',th,'hel-table-sort');mk('span',k,'hel-table-sort-label',x+(by===i?(up>0?' ↑':' ↓'):''));k.onclick=()=>{up=by===i?-up:1;by=i;draw()}});
 L.forEach(r=>{const tr=mk('tr',b,'hel-table-row');C.forEach(([i])=>{const td=mk('td',tr,i===4?'num':'');if(i===3)badge(td,r[3]);else{td.textContent=i===4?r[4].toLocaleString('en'):r[i];td.title=td.textContent;td.contentEditable='plaintext-only';td.onblur=()=>{r[i]=i===4?+td.textContent.replace(/\D/g,''):td.textContent}}})})}
vt.onclick=()=>{view='t';draw()};vb.onclick=()=>{view='b';draw()};flt.onclick=()=>{find.hidden=!find.hidden;flt.classList.toggle('is-active',!find.hidden);if(!find.hidden)q.focus()};q.oninput=draw;
add.onclick=()=>{R.unshift(['New place','','','Want to go',0]);view='t';by=-1;draw()};draw();
</script>
```

A narrow pane shows the name and one more column; Columns moves into More.

```mockup
title: New base (pick where its rows live)
width: 460
height: 290
<style>.nw{display:flex;flex-direction:column;gap:var(--size-4-3)}.nw h4{margin:0}.nw .hel-input{width:100%}.nw .end{display:flex;justify-content:flex-end;gap:var(--size-4-2)}</style><div class="nw"><h4>New base</h4><input class="hel-input" type="text" value="Places in Japan" aria-label="Name">
<div class="hel-choice-list" role="listbox" aria-label="Where its rows live"><div class="hel-choice" role="option" tabindex="0" aria-selected="false"><span class="hel-choice-icon"><svg class="svg-icon lucide-file-text" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Notes</span></div><div class="hel-choice-detail">Each row is a note in this project. Nothing leaves this computer.</div></div></div><div class="hel-choice is-selected" role="option" tabindex="0" aria-selected="true"><span class="hel-choice-icon"><svg class="svg-icon lucide-cloud" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9"/></svg></span><div class="hel-choice-body"><div class="hel-choice-title"><span class="hel-choice-text">Online</span><span class="hel-badge is-accent hel-choice-tag">Free to 500 MB</span></div><div class="hel-choice-detail">Rows go in your own Cloudflare database, so your other computers see them too.</div></div></div></div>
<div class="end"><button class="hel-button">Cancel</button><button class="hel-button mod-cta">Create</button></div></div>
<script>const o=[...document.querySelectorAll('.hel-choice')];o.forEach(x=>x.onclick=()=>o.forEach(y=>{y.classList.toggle('is-selected',y===x);y.setAttribute('aria-selected',y===x)}))</script>
```

## Which backend

| | Cloudflare D1 | Supabase |
| --- | --- | --- |
| Free | 5 GB in all, 500 MB for each of 10 databases | 500 MB for each of 2 projects |
| When you do not use it | Stays on | Paused after a week |
| Daily limit | 100,000 rows written, 5 million read | None on rows |
| Next step up | Workers Paid; 5 GB included, then $0.75 per GB a month | $25 a month |
| Already in Helenite | Deploy keeps a token and talks to D1 over the web | Deploy uses its command-line tool |

**My pick is Cloudflare D1.** A base you open twice a month must not be paused when you do. Prices are from both companies' pages in December 2026.

All online bases share one database, a table each, so the limit of 10 databases does not matter.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Backend | Cloudflare D1, with room for a second one | Supabase first, or both at once |
| Whose account | Your own, with a token that may only use D1 | A database run by Helenite |
| Base over notes | Obsidian's `.base` file. Parts we do not draw are kept, and named in a line at the top | Our own format |
| Online base | A `.table` file with the columns and views. It holds no rows and no token | Extra fields in `.base`, which Obsidian would show as a wrong list |
| Your notes | Never sent online by a base | Copying notes up to make them faster |
| Two edits to one row | The second is refused and shows both values | The last one wins in silence |
| Offline | The last rows it read, read only, with the time | Edits that wait and may clash |
| Delete a base file | The online rows stay. **More** has "Delete the rows too", which asks | Losing data with a file |
| Near the free limit | A line at the top. It never upgrades a plan | Failing without a word |
| Empty | "No rows yet. Add one with +, or bring in a CSV." | An empty grid |

## Where it is built

A new plugin in this repository, `catalog/plugins/bases`. Checked in the code:

- Deploy already has the pieces: a Cloudflare token as an account type, kept in the keychain (`catalog/plugins/deploy/src/accounts.ts`), a list of the only requests that may go out (`cloudflare-token.ts`), and rows read and written with a version check (`providers/cloudflare-notes.ts`).
- Bases gets a token of its own. An account type belongs to the plugin that declares it, and Deploy's token can also change who opens your apps.
- Notes: `metadataCache` has their properties, and `fileManager.processFrontMatter` writes one back.
- `TextFileView` opens the two kinds of file; `ui.table` and `ui.board` draw them.

It is built in two parts, each useful alone: bases over notes, then online.

The main risk is Obsidian's filter and formula language, which is large. The first version reads simple filters (is, is not, contains, has tag, in folder) and shows formulas as "not supported".

## Not in the first version

Supabase, formulas, gallery and map views, links between bases, sharing with other people, live updates while a base is open on two computers, vault apps reading a base, and a tool that lets agents add rows directly (they can write a CSV for you to bring in).
