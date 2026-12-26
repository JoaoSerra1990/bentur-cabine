// Editor: arrastar, redimensionar, numerar e duplicar os quadros das fotos.
import { LAYOUTS, POSE_COLORS, MAX_POSE, slotsFor, posesOf, compose } from './layout.js';
const $=id=>document.getElementById(id), MIN=80, SNAP=14;
let cfg, art, slots, sel, past, scale, onDone, frame, changed;
const L=()=>LAYOUTS[cfg.layout], clone=()=>slots.map(s=>({...s}));
const remember=()=>{ past.push({slots:clone(),mode:cfg.artMode?.[cfg.layout],changed}); if(past.length>60) past.shift(); };
const clamp=s=>{ const l=L(); s.w=Math.round(Math.min(l.w,Math.max(MIN,s.w))); s.h=Math.round(Math.min(l.h,Math.max(MIN,s.h))); s.x=Math.round(Math.min(l.w-s.w,Math.max(0,s.x))); s.y=Math.round(Math.min(l.h-s.h,Math.max(0,s.y))); };

export function openEditor(config,image,done){ cfg=structuredClone(config); art=image; onDone=done; slots=slotsFor(cfg,!!art).map(s=>({...s})); sel=0; past=[]; changed=false; layout(); }
export function layout(){ if(!cfg||!$('edStage').offsetParent) return; const l=L(), box=$('edStage').parentElement; scale=Math.min((box.clientWidth-24)/l.w,(box.clientHeight-24)/l.h); $('edStage').style.width=l.w*scale+'px'; $('edStage').style.height=l.h*scale+'px'; draw(); }
function paint(){ frame=0; const c=compose([],{...cfg,slots:{...cfg.slots,[cfg.layout]:slots}},art,Math.min(1,scale*Math.min(2,devicePixelRatio||1))); $('edCanvas').replaceChildren(c); }
function draw(){
  frame||=requestAnimationFrame(paint);
  const wrap=$('edBoxes'); while(wrap.children.length>slots.length) wrap.lastChild.remove();
  slots.forEach((s,i)=>{ let b=wrap.children[i]; if(!b){ b=document.createElement('div'); b.className='box'; b.tabIndex=0; b.innerHTML='<b></b><i></i>'; wrap.append(b); }
    b.dataset.i=i; b.classList.toggle('sel',i===sel); b.setAttribute('role','button'); b.setAttribute('aria-label',`Quadro da pose ${s.n}`); b.firstChild.textContent=s.n; b.style.setProperty('--c',POSE_COLORS[s.n-1]);
    Object.assign(b.style,{left:s.x*scale+'px',top:s.y*scale+'px',width:s.w*scale+'px',height:s.h*scale+'px'}); });
  const s=slots[sel], l=L(); $('edCut').hidden=!l.half; $('edMirror').hidden=!l.half; if(l.half) $('edCut').style.left=l.half*scale+'px';
  for(const k of 'xywh'){ const el=$('ed_'+k); el.disabled=!s; if(document.activeElement!==el) el.value=s?s[k]:''; }
  $('edPose').textContent=s?s.n:'–'; $('edDup').disabled=$('edDel').disabled=$('edPoseLess').disabled=$('edPoseMore').disabled=!s; $('edUndo').disabled=!past.length;
  $('edMode').hidden=!art; $('edMode').value=cfg.artMode?.[cfg.layout]||'front';
  const n=posesOf(slots).length; $('edInfo').textContent=`${n} ${n===1?'pose':'poses'} · ${slots.length} ${slots.length===1?'quadro':'quadros'}`;
}
function edit(fn){ remember(); changed=true; fn(); slots.forEach(clamp); draw(); }
// alinha com as bordas e centros dos outros quadros, da página e das metades
function snap(s,skip){ const l=L(), cols=l.half?[[0,l.half],[l.half,l.w]]:[[0,l.w]];
  const xs=cols.flatMap(([a,b])=>[a,(a+b)/2,b]), ys=[0,l.h/2,l.h]; slots.forEach((o,i)=>{ if(i!==skip){ xs.push(o.x,o.x+o.w/2,o.x+o.w); ys.push(o.y,o.y+o.h/2,o.y+o.h); } });
  const near=(p,size,list)=>{ let best=SNAP+1,d=0; for(const e of [0,size/2,size]) for(const t of list){ const v=t-(p+e); if(Math.abs(v)<best){best=Math.abs(v);d=v;} } return p+d; };
  s.x=near(s.x,s.w,xs); s.y=near(s.y,s.h,ys); }

let drag=null;
$('edBoxes').addEventListener('pointerdown',e=>{ const b=e.target.closest('.box'); if(!b||drag) return; e.preventDefault(); document.activeElement?.blur(); sel=+b.dataset.i; drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:{...slots[sel]},size:e.target.tagName==='I',moved:false}; $('edBoxes').setPointerCapture(e.pointerId); draw(); });
$('edBoxes').addEventListener('pointermove',e=>{ if(!drag||e.pointerId!==drag.id) return; const dx=(e.clientX-drag.x)/scale, dy=(e.clientY-drag.y)/scale, s=slots[sel], f=drag.from, l=L();
  if(!drag.moved){ if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4) return; remember(); drag.moved=changed=true; }
  if(drag.size){ s.w=Math.min(l.w-f.x,f.w+dx); s.h=Math.min(l.h-f.y,f.h+dy); } else { s.x=f.x+dx; s.y=f.y+dy; snap(s,sel); }
  clamp(s); draw(); });
for(const t of ['pointerup','pointercancel']) $('edBoxes').addEventListener(t,e=>{ if(drag?.id===e.pointerId){ drag=null; draw(); } });
$('edBoxes').addEventListener('keydown',e=>{ const b=e.target.closest('.box'), d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!b) return; if(e.key==='Enter'||e.key===' '){ sel=+b.dataset.i; draw(); } if(d){ e.preventDefault(); sel=+b.dataset.i; edit(()=>{ slots[sel].x+=d[0]*(e.shiftKey?20:2); slots[sel].y+=d[1]*(e.shiftKey?20:2); }); } });

const pose=d=>edit(()=>{ slots[sel].n=Math.min(MAX_POSE,Math.max(1,slots[sel].n+d)); });
$('edPoseLess').onclick=()=>pose(-1); $('edPoseMore').onclick=()=>pose(1);
$('edAdd').onclick=()=>edit(()=>{ const l=L(), used=posesOf(slots), w=(l.half||l.w)*.6; let n=1; while(used.includes(n)&&n<MAX_POSE) n++; slots.push({n,x:((l.half||l.w)-w)/2,y:l.h*.35,w,h:w*.8}); sel=slots.length-1; });
$('edDup').onclick=()=>edit(()=>{ const l=L(), s=slots[sel], c={...s}; let x=l.half&&(s.x+s.w/2<l.half?s.x+l.half:s.x-l.half);
  if(l.half&&!slots.some(o=>Math.abs(o.x-x)<20&&Math.abs(o.y-s.y)<20)) c.x=x; else { c.x+=40; c.y+=40; } slots.push(c); sel=slots.length-1; });
$('edDel').onclick=()=>edit(()=>{ slots.splice(sel,1); sel=Math.max(0,sel-1); });
// copia a metade do quadro selecionado para a outra
$('edMirror').onclick=()=>edit(()=>{ const h=L().half, right=s=>s.x+s.w/2>=h, from=slots[sel]?right(slots[sel]):false, base=from?h:0, keep=slots.filter(s=>right(s)===from);
  keep.forEach(s=>{ s.w=Math.min(s.w,h); s.x=Math.min(base+h-s.w,Math.max(base,s.x)); }); const me=keep.indexOf(slots[sel]);
  slots=[...keep,...keep.map(s=>({...s,x:s.x+(from?-h:h)}))].sort((a,b)=>right(a)-right(b)); sel=me<0?0:me; });
$('edReset').onclick=()=>{ remember(); const c={...cfg,slots:{}}; slots=slotsFor(c,!!art).map(s=>({...s})); sel=0; changed='reset'; draw(); };
$('edUndo').onclick=()=>{ const p=past.pop(); if(!p) return; slots=p.slots; cfg.artMode={...cfg.artMode,[cfg.layout]:p.mode}; changed=p.changed; sel=Math.min(sel,Math.max(0,slots.length-1)); draw(); };
$('edMode').onchange=e=>{ remember(); cfg.artMode={...cfg.artMode,[cfg.layout]:e.target.value}; draw(); };
for(const k of 'xywh') $('ed_'+k).onchange=e=>{ const v=parseInt(e.target.value); if(slots[sel]&&Number.isFinite(v)) edit(()=>slots[sel][k]=v); e.target.value=slots[sel]?.[k]??''; };
$('edDone').onclick=()=>{ if(!slots.length) return $('edInfo').textContent='Adicione pelo menos um quadro'; const all={...cfg.slots}; if(changed==='reset') delete all[cfg.layout]; else if(changed) all[cfg.layout]=slots; onDone({slots:all,artMode:cfg.artMode}); };
