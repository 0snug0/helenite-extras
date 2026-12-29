# 3D models

STL and 3MF files open in a tab, where you turn them with the mouse. When an agent writes the file again, the model changes in front of you. **To approve it, move its ticket to Up next.**

## Why

You design parts for printing: `~/Personal` holds ten STL and 3MF files, in `workbench`, `ussa_sled` and `ussa_sled_claude`, next to OpenSCAD and Blender sources. `workbench` also has 30 preview pictures of those parts, which a viewer would mostly replace.

Helenite opens none of these files: a file that is not text, a picture, sound or video "has no viewer" (`docs/site/write/attachments.mdx`, Limits). None of the three folders is a Helenite project yet, and this would be a reason to make them one.

It also shows what Helenite is for: ask for "a planter, 8 cm high", and watch it change beside the chat.

## What changes

- Clicking an `.stl` or `.3mf` file opens it as a model. Drag to turn it, scroll to zoom.
- The line at the bottom gives its size, triangles and file size.
- When the file changes on disk, the model is drawn again from the same angle.
- The arrows step through the models in the folder, as they do for pictures.

```mockup
title: A model in a tab (drag to turn it, scroll to zoom)
width: 680
height: 500
<style>
.md{display:flex;flex-direction:column;height:472px}.md .hel-toolbar{flex-wrap:nowrap;padding:var(--size-4-2) var(--size-4-3)}.sp{flex:1}.md .name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.md canvas{flex:1;min-height:0;width:100%;display:block;cursor:grab;color:var(--color-blue);touch-action:none}
.facts{display:flex;flex-wrap:wrap;gap:var(--size-4-1) var(--size-4-3);padding:var(--size-4-2) var(--size-4-3);color:var(--text-muted);font-size:var(--font-ui-small);border-top:1px solid var(--background-modifier-border)}.facts span{white-space:nowrap}
</style><div class="md"><div class="hel-toolbar" role="toolbar" aria-label="Model"><span class="name">Desk planter.stl</span><span class="sp"></span><button class="hel-button clickable-icon is-icon" aria-label="Previous in folder" title="Previous in folder" ><span class="hel-button-icon"><svg class="svg-icon lucide-chevron-left" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Next in folder" title="Next in folder" ><span class="hel-button-icon"><svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Show edges" title="Show edges" id="edges" aria-pressed="false"><span class="hel-button-icon"><svg class="svg-icon lucide-grid-3x3" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Reset the view" title="Reset the view" id="reset"><span class="hel-button-icon"><svg class="svg-icon lucide-scan" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg></span></button></div>
<canvas id="c"></canvas><div class="facts"><span>STL</span><span title="Width × depth × height">92 × 92 × 78 mm</span><span id="tri"></span><span>179 KB</span><span>2 of 5</span></div></div>
<script>
const A=72,Z=18,V=[],F=[];const ring=(r,z,tw)=>{const s=V.length;for(let i=0;i<A;i++){const a=i/A*6.28318,q=r*(1+.1*Math.cos(8*(a+tw)));V.push([q*Math.cos(a),q*Math.sin(a),z])}return s};
const join=(p,q)=>{for(let i=0;i<A;i++){const j=(i+1)%A;F.push([p+i,p+j,q+j,q+i])}};
let last;for(let k=0;k<=Z;k++){const t=k/Z,s=ring(27+15*t-5*Math.sin(t*3.14),-39+78*t,t*.9);if(k)join(last,s);last=s}
let rim=ring(38,39,.9);join(last,rim);for(let k=1;k<=6;k++){const s=ring(38-k*1.6,39-k*8,.9-k*.08);join(rim,s);rim=s}
const soil=V.length;V.push([0,0,-9]);for(let i=0;i<A;i++)F.push([rim+i,rim+(i+1)%A,soil]);
tri.textContent=F.reduce((n,f)=>n+f.length-2,0).toLocaleString('en')+' triangles';
let yaw=.5,pit=.5,zoom=1,edge=false;const x=c.getContext('2d');
function draw(){const d=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;c.width=w*d;c.height=h*d;x.scale(d,d);const col=getComputedStyle(c).color.match(/[\d.]+/g).map(Number),line=getComputedStyle(document.body).getPropertyValue('--background-modifier-border')||'gray';
 const s=Math.min(w,h)/128*zoom,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit);
 const pr=([a,b,z])=>{const u=a*cy-b*sy,v=a*sy+b*cy;return[w/2+u*s,h/2-(z*cp-v*sp)*s,v*cp+z*sp]};
 x.strokeStyle=line;x.lineWidth=1;for(let i=-60;i<=60;i+=12)for(const [p,q] of [[[i,-60,-39],[i,60,-39]],[[-60,i,-39],[60,i,-39]]]){const a=pr(p),b=pr(q);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke()}
 const P=V.map(pr);F.map(f=>{const [a,b,e]=[P[f[0]],P[f[1]],P[f[2]]];const n=[(b[1]-a[1])*(e[2]-a[2])-(b[2]*1-a[2])*(e[1]-a[1]),(b[2]-a[2])*(e[0]-a[0])-(b[0]-a[0])*(e[2]-a[2]),(b[0]-a[0])*(e[1]-a[1])-(b[1]-a[1])*(e[0]-a[0])];const m=Math.hypot(...n)||1;return{f,z:f.reduce((t,i)=>t+P[i][2],0)/f.length,l:.42+.72*Math.max(0,(-n[0]*.45-n[1]*.55+n[2]*.7)/m*(n[2]<0?-1:1))}}).sort((a,b)=>a.z-b.z).forEach(({f,l})=>{const k=Math.max(.25,Math.min(1.15,l));x.fillStyle='rgb('+col.slice(0,3).map(v=>Math.min(255,v*k))+')';x.strokeStyle=edge?line:x.fillStyle;x.beginPath();f.forEach((i,j)=>j?x.lineTo(P[i][0],P[i][1]):x.moveTo(P[i][0],P[i][1]));x.closePath();x.fill();x.stroke()})}
let at=null;c.onpointerdown=e=>{at=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!at)return;yaw+=(e.clientX-at[0])*.01;pit=Math.max(-1.5,Math.min(1.5,pit+(e.clientY-at[1])*.01));at=[e.clientX,e.clientY];draw()};c.onpointerup=()=>at=null;
c.onwheel=e=>{e.preventDefault();zoom=Math.max(.4,Math.min(4,zoom*(1-e.deltaY*.002)));draw()};reset.onclick=()=>{yaw=.5;pit=.5;zoom=1;draw()};edges.onclick=()=>{edge=!edge;edges.classList.toggle('is-active',edge);edges.setAttribute('aria-pressed',edge);draw()};
new ResizeObserver(draw).observe(c);draw();
</script>
```

Drag the planter. The grid icon shows the edges, and the last icon puts the view back.

```mockup
title: In a side panel
width: 380
height: 440
<style>
.md{display:flex;flex-direction:column;height:412px}.md .hel-toolbar{flex-wrap:nowrap;padding:var(--size-4-2) var(--size-4-3)}.sp{flex:1}.md .name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.md canvas{flex:1;min-height:0;width:100%;display:block;cursor:grab;color:var(--color-blue);touch-action:none}
.facts{display:flex;flex-wrap:wrap;gap:var(--size-4-1) var(--size-4-3);padding:var(--size-4-2) var(--size-4-3);color:var(--text-muted);font-size:var(--font-ui-small);border-top:1px solid var(--background-modifier-border)}.facts span{white-space:nowrap}
</style><div class="md"><div class="hel-toolbar" role="toolbar" aria-label="Model"><span class="name">Desk planter.stl</span><span class="sp"></span><button class="hel-button clickable-icon is-icon" aria-label="Previous in folder" title="Previous in folder" ><span class="hel-button-icon"><svg class="svg-icon lucide-chevron-left" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Next in folder" title="Next in folder" ><span class="hel-button-icon"><svg class="svg-icon lucide-chevron-right" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Show edges" title="Show edges" id="edges" aria-pressed="false"><span class="hel-button-icon"><svg class="svg-icon lucide-grid-3x3" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg></span></button><button class="hel-button clickable-icon is-icon" aria-label="Reset the view" title="Reset the view" id="reset"><span class="hel-button-icon"><svg class="svg-icon lucide-scan" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg></span></button></div>
<canvas id="c"></canvas><div class="facts"><span>STL</span><span title="Width × depth × height">92 × 92 × 78 mm</span><span id="tri" hidden></span><span>179 KB</span><span>2 of 5</span></div></div>
<script>
const A=72,Z=18,V=[],F=[];const ring=(r,z,tw)=>{const s=V.length;for(let i=0;i<A;i++){const a=i/A*6.28318,q=r*(1+.1*Math.cos(8*(a+tw)));V.push([q*Math.cos(a),q*Math.sin(a),z])}return s};
const join=(p,q)=>{for(let i=0;i<A;i++){const j=(i+1)%A;F.push([p+i,p+j,q+j,q+i])}};
let last;for(let k=0;k<=Z;k++){const t=k/Z,s=ring(27+15*t-5*Math.sin(t*3.14),-39+78*t,t*.9);if(k)join(last,s);last=s}
let rim=ring(38,39,.9);join(last,rim);for(let k=1;k<=6;k++){const s=ring(38-k*1.6,39-k*8,.9-k*.08);join(rim,s);rim=s}
const soil=V.length;V.push([0,0,-9]);for(let i=0;i<A;i++)F.push([rim+i,rim+(i+1)%A,soil]);
tri.textContent=F.reduce((n,f)=>n+f.length-2,0).toLocaleString('en')+' triangles';
let yaw=.5,pit=.5,zoom=1,edge=false;const x=c.getContext('2d');
function draw(){const d=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;c.width=w*d;c.height=h*d;x.scale(d,d);const col=getComputedStyle(c).color.match(/[\d.]+/g).map(Number),line=getComputedStyle(document.body).getPropertyValue('--background-modifier-border')||'gray';
 const s=Math.min(w,h)/128*zoom,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit);
 const pr=([a,b,z])=>{const u=a*cy-b*sy,v=a*sy+b*cy;return[w/2+u*s,h/2-(z*cp-v*sp)*s,v*cp+z*sp]};
 x.strokeStyle=line;x.lineWidth=1;for(let i=-60;i<=60;i+=12)for(const [p,q] of [[[i,-60,-39],[i,60,-39]],[[-60,i,-39],[60,i,-39]]]){const a=pr(p),b=pr(q);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke()}
 const P=V.map(pr);F.map(f=>{const [a,b,e]=[P[f[0]],P[f[1]],P[f[2]]];const n=[(b[1]-a[1])*(e[2]-a[2])-(b[2]*1-a[2])*(e[1]-a[1]),(b[2]-a[2])*(e[0]-a[0])-(b[0]-a[0])*(e[2]-a[2]),(b[0]-a[0])*(e[1]-a[1])-(b[1]-a[1])*(e[0]-a[0])];const m=Math.hypot(...n)||1;return{f,z:f.reduce((t,i)=>t+P[i][2],0)/f.length,l:.42+.72*Math.max(0,(-n[0]*.45-n[1]*.55+n[2]*.7)/m*(n[2]<0?-1:1))}}).sort((a,b)=>a.z-b.z).forEach(({f,l})=>{const k=Math.max(.25,Math.min(1.15,l));x.fillStyle='rgb('+col.slice(0,3).map(v=>Math.min(255,v*k))+')';x.strokeStyle=edge?line:x.fillStyle;x.beginPath();f.forEach((i,j)=>j?x.lineTo(P[i][0],P[i][1]):x.moveTo(P[i][0],P[i][1]));x.closePath();x.fill();x.stroke()})}
let at=null;c.onpointerdown=e=>{at=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!at)return;yaw+=(e.clientX-at[0])*.01;pit=Math.max(-1.5,Math.min(1.5,pit+(e.clientY-at[1])*.01));at=[e.clientX,e.clientY];draw()};c.onpointerup=()=>at=null;
c.onwheel=e=>{e.preventDefault();zoom=Math.max(.4,Math.min(4,zoom*(1-e.deltaY*.002)));draw()};reset.onclick=()=>{yaw=.5;pit=.5;zoom=1;draw()};edges.onclick=()=>{edge=!edge;edges.classList.toggle('is-active',edge);edges.setAttribute('aria-pressed',edge);draw()};
new ResizeObserver(draw).observe(c);draw();
</script>
```

A narrow pane leaves out the number of triangles, so the line stays one line.

## Decisions to lock

| Decision | Choice | Instead of |
| --- | --- | --- |
| Placement | The file's own tab, from the file explorer or a link | A separate 3D view |
| A plugin of its own | Yes | More kinds in Picture and video viewer: it would load a 3D engine for everybody |
| Colour | Your theme's blue; a 3MF file's own colours when it has them | The accent colour: it is nearly black in some themes |
| Units | Millimetres for STL, which names none; 3MF says its own | Asking each time |
| Turning by itself | No | A slow spin |
| Empty or damaged file | "Helenite cannot show this file", with **Open in default app** | A blank tab |
| A very large file | Asks before it draws one over 100 MB | Freezing the window |

## Where it is built

A new plugin in this repository, `catalog/plugins/model-viewer`. Checked in the code:

- `registerView` and `registerExtensions` give a kind of file its own tab, and the vault's `modify` event says when it changed. Picture and video viewer works this way (`catalog/plugins/media-viewer/src`).
- `vault.readBinary` reads the file (`packages/obsidian-api/src/vault/vault.ts` in the helenite repository).
- The terminal already draws with WebGL, so the app allows it (`plugins/core-terminal/src/view.ts`).
- A large library can be built into a plugin: Diagrams does it with mermaid.

The 3D engine is new here. The plan is three.js, which has readers for both formats. Loading a file with it inside Helenite is the first step of the work, because it is not tried yet, and it is the main risk. Each closed tab must also free its graphics memory.

## Not in the first version

Drawing `.scad`, `.blend`, `.step` or `.obj` files, measuring between two points, a model inside a note, comparing with the version before, and sending to a printer.
