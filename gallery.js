// Galeria do evento: QR code geral e envio das fotos para o Google Drive do operador.
import qrcode from './vendor-qrcode.js';
import * as db from './store.js';

export const isLink=u=>/^https:\/\/\S+$/.test(u||'');
export function drawQR(url,size){
  const q=qrcode(0,'M'); q.addData(url); q.make(); const n=q.getModuleCount(), cell=Math.max(1,Math.floor(size/(n+8))), c=document.createElement('canvas'); c.width=c.height=cell*(n+8);
  const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.fillStyle='#000';
  for(let r=0;r<n;r++) for(let k=0;k<n;k++) if(q.isDark(r,k)) x.fillRect((k+4)*cell,(r+4)*cell,cell,cell);
  return c;
}
// Plaquinha 10x15 para imprimir e deixar na mesa
export function qrCard(title,url){
  const c=document.createElement('canvas'); c.width=1200; c.height=1800; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,1200,1800); x.fillStyle='#17131f'; x.textAlign='center'; x.textBaseline='middle';
  const line=(t,y,size,w)=>{ do x.font=`${w} ${size}px system-ui,-apple-system,Roboto,sans-serif`; while(x.measureText(t).width>1000&&(size-=2)>24); x.fillText(t,600,y,1000); };
  line(title,230,130,800); const q=drawQR(url,1000); x.drawImage(q,(1200-q.width)/2,400); line('Aponte a câmera do celular',1530,64,700); line('e veja as fotos do evento',1615,64,500); return c;
}

async function call(cfg,body){
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(cfg.sendUrl)) throw new Error('O endereço do script precisa começar com https://script.google.com e terminar com /exec');
  // text/plain evita a pré-checagem que o Google não responde
  const r=await fetch(cfg.sendUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({chave:cfg.sendKey,...body}),signal:AbortSignal.timeout?.(60000)});
  let j; try{ j=await r.json(); }catch{ throw new Error('O Google não aceitou. Confira se o script está liberado para "Qualquer pessoa"'); }
  if(!j.ok) throw new Error(j.erro||'O script recusou o envio'); return j;
}
export async function createEvent(cfg){ const d=new Date(), day=[d.getDate(),d.getMonth()+1,d.getFullYear()].map(v=>String(v).padStart(2,'0')).join('-'); const j=await call(cfg,{acao:'evento',nome:`${cfg.title} ${day}`}); if(!isLink(j.url)) throw new Error('O script não devolveu o link'); return {id:j.id,url:j.url}; }

export async function sendPrint(cfg,blob,copies,cut,id){ return call(cfg,{acao:'imprimir',id,copias:copies,corte:cut,dados:await b64(blob)}); }
const b64=blob=>new Promise((ok,no)=>{ const r=new FileReader(); r.onload=()=>ok(r.result.split(',')[1]); r.onerror=()=>no(r.error); r.readAsDataURL(blob); });
let working=false, timer, device;
export let lastError='';
// Envia a fila uma por uma. Sem internet, a foto continua na fila e tenta de novo.
export async function sendQueue(getCfg,onChange){
  if(working) return; working=true; clearTimeout(timer); lastError='';
  try{
    device??=await db.get('device'); if(!device){ device=Math.random().toString(36).slice(2,8); await db.set('device',device); }
    for(const item of await db.queued()){
      if(item.hold) continue; if(!getCfg().sendUrl) break;
      const p=await db.getPhoto(item.id); if(p) await call(getCfg(),{acao:'foto',evento:item.ev,arquivo:`foto-${device}-${p.at}.jpg`,dados:await b64(p.blob)});
      await db.unqueue(item.id); onChange();
    }
    if((await db.queued()).some(q=>!q.hold)&&getCfg().sendUrl) timer=setTimeout(()=>sendQueue(getCfg,onChange),500);
  }catch(e){ lastError=e instanceof TypeError||e.name==='TimeoutError'?'Sem internet. Vou tentar de novo sozinho.':e.message; timer=setTimeout(()=>sendQueue(getCfg,onChange),30000); }
  finally{ working=false; onChange(); }
}
