// Montagem da foto final a 300 dpi. Medidas em pixels (10x15 cm = 1200x1800).
export const LAYOUTS = {
  one:   { w:1200, h:1800, shots:1, slots:[[60,60,1080,1380]], full:[[0,0,1200,1800]], foot:[[0,1440,1200,360]] },
  wide:  { w:1800, h:1200, shots:1, slots:[[60,60,1680,900]], full:[[0,0,1800,1200]], foot:[[0,960,1800,240]] },
  four:  { w:1200, h:1800, shots:4, slots:[[60,60,525,690],[615,60,525,690],[60,780,525,690],[615,780,525,690]], foot:[[0,1470,1200,330]] },
  strip: { w:1200, h:1800, shots:3, slots:[[45,60,510,450],[45,535,510,450],[45,1010,510,450]], foot:[[0,1460,600,340]], twin:600 },
};
export function slotsFor(name, hasFrame){ const l=LAYOUTS[name]; return hasFrame && l.full ? l.full : l.slots; }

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
export function compose(shots, cfg, frame){
  const l=LAYOUTS[cfg.layout], c=document.createElement('canvas'); c.width=l.w; c.height=l.h;
  const ctx=c.getContext('2d'); ctx.fillStyle=frame?'#fff':cfg.color; ctx.fillRect(0,0,l.w,l.h);
  const slots=slotsFor(cfg.layout,!!frame), fw=frame&&(frame.naturalWidth||frame.width), fh=frame&&(frame.naturalHeight||frame.height);
  const single=l.twin && frame && fw/fh<.5; // moldura feita para uma tira só
  for(const dx of l.twin?[0,l.twin]:[0]){
    slots.forEach(([x,y,w,h],i)=>{ const s=shots[i];
      if(s) cover(ctx,s,x+dx,y,w,h); else { ctx.fillStyle='#8d8698'; ctx.fillRect(x+dx,y,w,h); } });
    if(!frame) for(const [x,y,w,h] of l.foot){
      ctx.fillStyle=readable(cfg.color); ctx.textAlign='center'; ctx.textBaseline='middle';
      const cx=x+dx+w/2, both=cfg.title&&cfg.sub;
      if(cfg.title) text(ctx,cfg.title,cx,y+h*(both?.4:.5),w-120,Math.round(h*.3),800);
      if(cfg.sub) text(ctx,cfg.sub,cx,y+h*(both?.7:.5),w-120,Math.round(h*.14),500);
    }
    if(single) ctx.drawImage(frame,dx,0,l.twin,l.h);
  }
  if(frame&&!single) ctx.drawImage(frame,0,0,l.w,l.h);
  return c;
}
