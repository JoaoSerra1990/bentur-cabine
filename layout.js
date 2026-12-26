// Montagem da foto final. Medidas em pixels; impressos a 300 dpi (10x15 cm = 1200x1800).
// Cada quadro tem n = número da pose. Quadros com o mesmo n repetem a mesma foto.
const two=(half,list)=>[0,half].flatMap(dx=>list.map(([x,y,w,h],i)=>({n:i+1,x:x+dx,y,w,h})));
export const LAYOUTS = {
  full:     { w:1200, h:1800, print:true, slots:[{n:1,x:60,y:60,w:1080,h:1380}], foot:[0,1440,1200,360] },
  polaroid: { w:1800, h:1200, print:true, half:900, white:true, slots:two(900,[[60,60,780,840]]), foot:[0,900,900,300] },
  strip3:   { w:1200, h:1800, print:true, half:600, slots:two(600,[[45,60,510,450],[45,535,510,450],[45,1010,510,450]]), foot:[0,1460,600,340] },
  strip4:   { w:1200, h:1800, print:true, half:600, slots:two(600,[[45,45,510,345],[45,405,510,345],[45,765,510,345],[45,1125,510,345]]), foot:[0,1470,600,330] },
  story:    { w:1080, h:1920, print:false, slots:[{n:1,x:60,y:60,w:960,h:1440}], foot:[0,1520,1080,340] },
};
export const POSE_COLORS=['#5c9e4a','#3f86c4','#d9a02b','#b8578f','#7a62c9','#4aa39a'];
export const MAX_POSE=POSE_COLORS.length;
export function slotsFor(cfg, hasArt){
  const l=LAYOUTS[cfg.layout], mine=cfg.slots?.[cfg.layout]; if(mine) return mine;
  return hasArt&&!l.half ? [{n:1,x:0,y:0,w:l.w,h:l.h}] : l.slots;
}
export const posesOf=slots=>[...new Set(slots.map(s=>s.n))].sort((a,b)=>a-b);

export function readable(hex){
  const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);
  const L=.2126*c[0]+.7152*c[1]+.0722*c[2];
  return (L+.05)/(.0575) >= 1.05/(L+.05) ? '#17131f' : '#ffffff';
}
function cover(ctx,img,x,y,w,h){
  const iw=img.videoWidth||img.naturalWidth||img.width, ih=img.videoHeight||img.naturalHeight||img.height;
  const s=Math.max(w/iw,h/ih), sw=w/s, sh=h/s;
  ctx.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h);
}
function text(ctx,str,cx,cy,max,size,weight){
  do { ctx.font=`${weight} ${size}px system-ui,-apple-system,Roboto,sans-serif`; } while(ctx.measureText(str).width>max && (size-=2)>18);
  ctx.fillText(str,cx,cy,max);
}
// shots: { númeroDaPose: imagem }. Sem a imagem, desenha o quadro numerado.
export function compose(shots, cfg, art, scale=1){
  const l=LAYOUTS[cfg.layout], c=document.createElement('canvas'); c.width=Math.round(l.w*scale); c.height=Math.round(l.h*scale);
  const ctx=c.getContext('2d'); ctx.scale(scale,scale);
  const bg=art||l.white?'#ffffff':cfg.color; ctx.fillStyle=bg; ctx.fillRect(0,0,l.w,l.h);
  const drawArt=()=>{ const ratio=(art.naturalWidth||art.width)/(art.naturalHeight||art.height), whole=l.w/l.h;
    // arte feita só para uma metade é repetida na outra
    if(l.half&&Math.abs(Math.log(ratio/(whole/2)))<Math.abs(Math.log(ratio/whole))) for(const dx of [0,l.half]) ctx.drawImage(art,dx,0,l.half,l.h);
    else ctx.drawImage(art,0,0,l.w,l.h); };
  const back=art&&cfg.artMode?.[cfg.layout]==='back';
  if(back) drawArt();
  if(!art) for(const dx of l.half?[0,l.half]:[0]){
    const [x,y,w,h]=l.foot, cx=x+dx+w/2, both=cfg.title&&cfg.sub;
    ctx.fillStyle=readable(bg); ctx.textAlign='center'; ctx.textBaseline='middle';
    if(cfg.title) text(ctx,cfg.title,cx,y+h*(both?.4:.5),w-120,Math.round(h*.3),800);
    if(cfg.sub) text(ctx,cfg.sub,cx,y+h*(both?.7:.5),w-120,Math.round(h*.14),500);
  }
  for(const {n,x,y,w,h} of slotsFor(cfg,!!art)){
    if(shots[n]) cover(ctx,shots[n],x,y,w,h);
    else { ctx.fillStyle=POSE_COLORS[(n-1)%MAX_POSE]; ctx.fillRect(x,y,w,h); ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle'; text(ctx,String(n),x+w/2,y+h/2,w,Math.round(Math.min(w,h)*.5),800); }
  }
  if(art&&!back) drawArt();
  return c;
}
