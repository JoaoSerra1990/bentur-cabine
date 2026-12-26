import { LAYOUTS, slotsFor, posesOf, compose, readable } from './layout.js';
import { openEditor, layout as fitEditor } from './editor.js';
import * as db from './store.js';
import * as gal from './gallery.js';

const $=id=>document.getElementById(id), wait=ms=>new Promise(r=>setTimeout(r,ms));
const DEFAULTS={title:'Sua festa',sub:'Toque para começar',layout:'full',seconds:3,gap:3,camera:'user',maxCopies:2,color:'#ff6a3d',pin:'',canPrint:true,canShare:true,gallery:'',showQr:true,sendUrl:'',sendKey:'',printVia:'device'};
let cfg={...DEFAULTS}, frame=null, logoUrl='', stream=null, run=0, current=null, copies=1, printed=0, idle, lock, resultUrl='', previewUrl='', thumbs=[], busy=false, startOver=false;

function show(id){ document.querySelectorAll('.screen').forEach(s=>s.hidden=s.id!==id); clearTimeout(idle);
  if(id==='review'||id==='problem') idle=setTimeout(finish,60000); }
let tt; function toast(m){ $('toast').textContent=m; $('toast').classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>$('toast').classList.remove('on'),3500); }
function ask(msg,{pin=false}={}){ return new Promise(ok=>{ const d=$('dlg'); $('dlgText').textContent=msg; $('dlgInput').hidden=!pin; $('dlgInput').value=''; d.returnValue='no';
  d.onclose=()=>ok(d.returnValue==='yes'?(pin?$('dlgInput').value:true):null); d.showModal(); if(pin) $('dlgInput').focus(); }); }
const loadImg=blob=>new Promise((ok,no)=>{ const u=URL.createObjectURL(blob), i=new Image(); i.onload=()=>{ok(i);URL.revokeObjectURL(u);}; i.onerror=()=>{no(new Error('Imagem inválida'));URL.revokeObjectURL(u);}; i.src=u; });
const jpg=c=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('Sem memória para montar a foto')),'image/jpeg',.94));

function paintStart(){ document.documentElement.style.setProperty('--accent',cfg.color); document.documentElement.style.setProperty('--on',readable(cfg.color));
  $('startTitle').textContent=cfg.title; $('startSub').textContent=cfg.sub; $('startLogo').hidden=!logoUrl; if(logoUrl) $('startLogo').src=logoUrl;
  const qr=cfg.showQr&&gal.isLink(cfg.gallery); $('startQr').hidden=!qr; if(qr) $('startQr').firstElementChild.replaceChildren(gal.drawQR(cfg.gallery,600)); }

// ---------- câmera ----------
function stopCam(){ stream?.getTracks().forEach(t=>t.stop()); stream=null; $('video').srcObject=null; }
async function startCam(){
  if(stream?.getVideoTracks()[0]?.readyState==='live') return;
  if(!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(),{name:'NoApi'});
  stopCam();
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:cfg.camera,width:{ideal:1920},height:{ideal:1440}}});
  const v=$('video'); v.srcObject=stream; v.classList.toggle('mirror',cfg.camera==='user'); await v.play();
  for(let i=0;i<50&&!v.videoWidth;i++) await wait(100);
  if(!v.videoWidth) throw new Error('A câmera não enviou imagem');
}
function camProblem(e){ stopCam();
  const m={NotAllowedError:'Libere a câmera para este site nos ajustes do aparelho.',NotFoundError:'Nenhuma câmera foi encontrada.',NotReadableError:'Outro aplicativo está usando a câmera. Feche-o e tente de novo.',NoApi:'Abra o app por um endereço https:// para usar a câmera.'};
  $('problemTitle').textContent='A câmera não abriu'; $('problemText').textContent=m[e.name]||e.message||'Tente de novo.'; show('problem'); }
let framing=1;
function sizeStage(){ const {w,h}=slotsFor(cfg,!!frame).find(s=>s.n===framing)||LAYOUTS[cfg.layout], mw=innerWidth-40, mh=innerHeight-190, s=Math.min(mw/w,mh/h); $('stage').style.width=w*s+'px'; $('stage').style.height=h*s+'px'; }
function grab(){ const v=$('video'), c=document.createElement('canvas'); c.width=v.videoWidth; c.height=v.videoHeight; c.getContext('2d').drawImage(v,0,0); return c; }

// ---------- sessão ----------
async function session(){
  const me=++run, poses=posesOf(slotsFor(cfg,!!frame)), n=poses.length, shots={}; framing=poses[0]; $('count').textContent=''; $('shotInfo').textContent='Abrindo a câmera…'; sizeStage(); show('capture'); keepAwake();
  try{ await startCam(); }catch(e){ if(me===run) camProblem(e); return; }
  if(me!==run) return;
  for(let i=0;i<n;i++){
    framing=poses[i]; sizeStage();
    $('shotInfo').textContent=n>1?`Foto ${i+1} de ${n}`:'Olhe para a câmera';
    for(let s=i?cfg.gap:cfg.seconds;s>0;s--){ $('count').textContent=s; await wait(1000); if(me!==run) return; }
    $('count').textContent='';
    if(stream?.getVideoTracks()[0]?.readyState!=='live') return camProblem(new Error('A câmera foi interrompida. Tente de novo.'));
    shots[poses[i]]=grab(); $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on');
    if(i===n-1) await wait(350); if(me!==run) return;
  }
  $('shotInfo').textContent='Montando sua foto…';
  try{
    const cut=cfg.layout.startsWith('strip'), blob=await jpg(compose(shots,cfg,frame)); let id=null;
    try{ id=await db.addPhoto(blob,cut); }catch{ toast('A foto não ficou salva no aparelho. Envie ou imprima antes de sair.'); }
    if(id&&cfg.ev&&cfg.sendUrl) await db.enqueue(id,cfg.ev,me===run).catch(()=>toast('Esta foto não entrou na fila da galeria'));
    if(me!==run) return; openReview({blob,id,cut,held:!!(id&&cfg.ev&&cfg.sendUrl),ev:cfg.ev},false);
  }catch(e){ if(me!==run) return; $('problemTitle').textContent='A foto não ficou pronta'; $('problemText').textContent=e.message; show('problem'); }
}
function openReview(p,fromGallery){ current=p; startOver=fromGallery; copies=1; $('copies').textContent=1; URL.revokeObjectURL(resultUrl); $('result').src=resultUrl=URL.createObjectURL(p.blob);
  const canPrint=cfg.canPrint; $('print').hidden=!canPrint; $('copiesRow').hidden=!canPrint||cfg.maxCopies<2; $('share').hidden=!cfg.canShare; $('again').hidden=fromGallery; show('review'); }
// a foto só vai para a galeria quando o convidado aceita; se refizer, a anterior não é publicada
async function release(){ const p=current; if(!p?.held) return; p.held=false; try{ await db.enqueue(p.id,p.ev,false); send(); }catch{ toast('Esta foto não entrou na fila da galeria'); } }
async function redo(){ const p=current; if(p?.held){ p.held=false; await db.unqueue(p.id).catch(()=>{}); } session(); }
const send=()=>gal.sendQueue(()=>cfg,()=>{ if(!$('setup').hidden) paintGallery(); });
const isStrip=p=>!!p.cut;
function finish(){ release(); if(startOver){ startOver=false; return openSetup(true); } run++; stopCam(); current=null; show('start'); }

// ---------- impressão e envio ----------
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let job=null; // se a internet falhar, tocar de novo repete o MESMO pedido e não duplica a impressão
async function printVia(blob,n,cut){
  if(!cfg.sendUrl) return toast('Falta ligar o script do Google nas configurações');
  if(job?.blob!==blob||job.n!==n) job={blob,n,id:newId()};
  busy=true; $('print').disabled=true; toast('Enviando para a impressora…');
  try{ await gal.sendPrint(cfg,blob,n,cut,job.id); job=null; printed+=n; db.set('printed',printed).catch(()=>{}); toast(n>1?`${n} cópias na fila da impressora`:'Foto na fila da impressora'); }
  catch(e){ toast(e instanceof TypeError||e.name==='TimeoutError'?'Sem internet: a foto não foi para a impressora. Toque em Imprimir de novo.':e.message); }
  finally{ busy=false; $('print').disabled=false; }
}
async function printBlob(blob,n,cut=false){
  if(busy) return; if(cfg.printVia==='notebook') return printVia(blob,n,cut); busy=true;
  try{
    const img=await loadImg(blob), wide=img.naturalWidth>img.naturalHeight, url=URL.createObjectURL(blob), sheet=$('sheet'); sheet.replaceChildren();
    let st=$('pageSize'); if(!st){ st=document.createElement('style'); st.id='pageSize'; document.head.append(st); }
    st.textContent=`@page{size:${wide?'6in 4in':'4in 6in'};margin:0}`;
    await Promise.all(Array.from({length:n},()=>{ const i=new Image(); i.src=url; sheet.append(i); return i.decode(); }));
    window.print(); printed+=n; db.set('printed',printed).catch(()=>{}); setTimeout(()=>URL.revokeObjectURL(url),120000);
  }catch{ toast('Não consegui abrir a impressão. Use Enviar e escolha Imprimir.'); }
  finally{ busy=false; }
}
const fileOf=(p,i='')=>new File([p.blob],`foto-${p.id||Date.now()}${i}.jpg`,{type:'image/jpeg'});
function download(f){ const a=document.createElement('a'), u=URL.createObjectURL(f); a.href=u; a.download=f.name; a.click(); setTimeout(()=>URL.revokeObjectURL(u),60000); }
async function share(files){ if(navigator.canShare?.({files})){ try{ await navigator.share({files}); }catch(e){ if(e.name!=='AbortError') files.forEach(download); } } else files.forEach(download); }

// ---------- operador ----------
async function openSetup(skip){
  if(!skip&&cfg.pin){ const p=await ask('Digite a senha do operador',{pin:true}); if(p===null) return; if(p!==cfg.pin) return toast('Senha incorreta'); }
  run++; stopCam(); const f=$('form'); for(const k in DEFAULTS){ const el=f.elements[k]; if(el.type==='checkbox') el.checked=cfg[k]; else el.value=cfg[k]; }
  show('setup'); await refresh(); }
async function saveForm(){ const f=$('form').elements, next={...cfg}; for(const k in DEFAULTS) next[k]=f[k].type==='checkbox'?f[k].checked:f[k].value.trim();
  const secs=v=>Math.min(30,Math.max(1,parseInt(v)||3)); next.seconds=secs(next.seconds); next.gap=secs(next.gap);
  if(/^https:\/\/script\.google\.com\//.test(next.gallery)){ next.sendUrl=f.sendUrl.value=next.gallery; next.gallery=f.gallery.value=''; toast('Esse é o endereço do script. Já coloquei no campo certo.'); }
  if(next.gallery&&!gal.isLink(next.gallery)){ toast('O link da galeria precisa começar com https://'); next.gallery=''; }
  if(next.gallery!==cfg.gallery) next.ev=null;
  if(next.title!==cfg.title&&cfg.gallery&&next.gallery===cfg.gallery){ next.gallery=''; next.ev=null; f.gallery.value=''; toast('Nome do evento mudou: desliguei a galeria do evento anterior'); }
  f.seconds.value=next.seconds; f.gap.value=next.gap;
  const swap=next.layout!==cfg.layout; next.maxCopies=Math.min(10,Math.max(1,parseInt(next.maxCopies)||1)); cfg=next; if(swap) await loadFrame(); paintStart();
  try{ await db.set('cfg',cfg); }catch{ toast('Não consegui salvar a configuração neste aparelho'); } await preview(); }
let testBlob; async function preview(){ testBlob=await jpg(compose({},cfg,frame)); $('gapRow').hidden=posesOf(slotsFor(cfg,!!frame)).length<2; URL.revokeObjectURL(previewUrl); $('preview').src=previewUrl=URL.createObjectURL(testBlob);
  const l=LAYOUTS[cfg.layout]; $('frameHint').textContent=`Tamanho ideal da moldura: ${l.w}×${l.h} px${l.half?`, ou ${l.half}×${l.h} para uma metade (o app repete na outra)`:''}.`; }
async function loadFrame(){ frame=null; const f=await db.loadImage('frame:'+cfg.layout); if(f) frame=await loadImg(f); }
async function paintGallery(){ const on=gal.isLink(cfg.gallery), wait=(await db.queued().catch(()=>[])).length;
  $('galleryState').textContent=(!on?'Este evento ainda não tem galeria.':cfg.ev?'Galeria ligada: as fotos novas vão sozinhas para o Drive.':'QR code ligado. O app não envia fotos sozinho para este link.')+(wait?` ${wait} foto(s) esperando envio.`:'')+(gal.lastError?` ${gal.lastError}`:'');
  $('qrPreview').replaceChildren(...on?[gal.drawQR(cfg.gallery,600)]:[]); for(const b of ['saveQr','printQr','shareLink']) $(b).hidden=!on; }
async function refresh(){ await preview(); await paintGallery(); $('printed').textContent=printed; thumbs.forEach(u=>URL.revokeObjectURL(u)); thumbs=[]; $('gallery').replaceChildren();
  try{ const ids=await db.photoIds(); $('total').textContent=ids.length;
    for(const id of ids.reverse().slice(0,30)){ const p=await db.getPhoto(id); if(!p) continue; const b=document.createElement('button'), i=new Image(), u=URL.createObjectURL(p.blob); thumbs.push(u); i.src=u; i.alt='Abrir foto '+id; b.append(i); b.onclick=()=>openReview(p,true); $('gallery').append(b); }
  }catch{ toast('Não consegui ler as fotos salvas'); } }
async function pickImage(input,key){ const file=input.files[0]; input.value=''; if(!file) return; try{ const img=await loadImg(file); await db.saveImage(key,file); return {file,img}; }catch{ toast('Não consegui usar essa imagem'); } }

async function keepAwake(){ try{ if('wakeLock' in navigator&&(!lock||lock.released)) lock=await navigator.wakeLock.request('screen'); }catch{} }

$('go').onclick=session; $('cancel').onclick=()=>{ startOver=false; finish(); }; $('done').onclick=finish; $('again').onclick=redo; $('retry').onclick=session; $('home').onclick=()=>{ startOver=false; finish(); };
$('less').onclick=()=>$('copies').textContent=copies=Math.max(1,copies-1); $('more').onclick=()=>$('copies').textContent=copies=Math.min(cfg.maxCopies,copies+1);
$('print').onclick=()=>{ release(); printBlob(current.blob,copies,isStrip(current)); }; $('share').onclick=()=>{ release(); share([fileOf(current)]); }; $('testPrint').onclick=()=>printBlob(testBlob,1,cfg.layout.startsWith('strip'));
$('openSetup').onclick=()=>openSetup(false); $('closeSetup').onclick=async()=>{ await saveForm(); show('start'); keepAwake(); };
$('form').onsubmit=e=>e.preventDefault(); $('setup').addEventListener('change',async e=>{ if(e.target.name){ await saveForm(); paintGallery(); send(); } });
$('makeGallery').onclick=async()=>{ await saveForm(); if(!cfg.sendUrl) return toast('Primeiro cole o endereço do script do Google'); const b=$('makeGallery'); b.disabled=true; b.textContent='Criando…';
  try{ const title=cfg.title, ev=await gal.createEvent(cfg); if(title!==cfg.title) throw new Error('O nome mudou no meio. Toque de novo.'); cfg={...cfg,gallery:ev.url,ev:ev.id}; $('form').elements.gallery.value=ev.url; await db.set('cfg',cfg); paintStart(); toast('Galeria criada'); }
  catch(e){ toast(e instanceof TypeError?'Sem conexão com o Google. Confira a internet e o endereço do script.':e.message); } finally{ b.disabled=false; b.textContent='Criar galeria no Drive'; paintGallery(); } };
$('saveQr').onclick=()=>gal.drawQR(cfg.gallery,1200).toBlob(b=>share([new File([b],'qr-code-do-evento.png',{type:'image/png'})]),'image/png');
$('printQr').onclick=async()=>printBlob(await jpg(gal.qrCard(cfg.title,cfg.gallery)),1);
$('shareLink').onclick=async()=>{ try{ if(navigator.share) await navigator.share({title:cfg.title,url:cfg.gallery}); else { await navigator.clipboard.writeText(cfg.gallery); toast('Link copiado'); } }catch(e){ if(e.name!=='AbortError') toast('Não consegui enviar o link'); } };
addEventListener('online',()=>send());
$('frameFile').onchange=async e=>{ const r=await pickImage(e.target,'frame:'+cfg.layout); if(r){ frame=r.img; preview(); } };
$('logoFile').onchange=async e=>{ const r=await pickImage(e.target,'logo'); if(r){ URL.revokeObjectURL(logoUrl); logoUrl=URL.createObjectURL(r.file); paintStart(); toast('Logo salva'); } };
$('clearFrame').onclick=async()=>{ await db.saveImage('frame:'+cfg.layout,null); frame=null; preview(); };
$('clearLogo').onclick=async()=>{ await db.saveImage('logo',null); logoUrl=''; paintStart(); toast('Logo removida'); };
$('exportAll').onclick=async()=>{ const ids=await db.photoIds(); if(!ids.length) return toast('Ainda não há fotos'); toast(`Baixando ${ids.length} fotos…`); for(const id of ids){ const p=await db.getPhoto(id); if(p) download(fileOf(p)); await wait(400); } };
$('wipe').onclick=async()=>{ const n=await db.countPhotos(); if(!n) return toast('Ainda não há fotos'); const q=(await db.queued()).length; if(await ask(`${q?`${q} foto(s) ainda não foram para a galeria. `:''}Apagar ${n} foto(s) deste aparelho? Não dá para desfazer. Baixe todas antes.`)){ await db.wipePhotos(); printed=0; await db.set('printed',0); refresh(); } };
document.addEventListener('pointerdown',()=>{ if(!$('review').hidden){ clearTimeout(idle); idle=setTimeout(finish,60000); } });
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(!$('capture').hidden){ startOver=false; finish(); } } else keepAwake(); });
addEventListener('resize',()=>{ sizeStage(); fitEditor(); });
$('openEditor').onclick=async()=>{ await saveForm(); show('editor'); openEditor(cfg,frame,async r=>{ cfg={...cfg,...r}; show('setup'); try{ await db.set('cfg',cfg); }catch{ toast('Não consegui salvar o modelo neste aparelho'); } await preview(); $('openEditor').scrollIntoView({block:'center'}); }); };

(async()=>{
  try{ cfg={...DEFAULTS,...await db.get('cfg')}; if(!LAYOUTS[cfg.layout]) cfg.layout='full'; for(const q of await db.queued()) if(q.hold) await db.enqueue(q.id,q.ev,false); printed=await db.get('printed')||0; await loadFrame(); const l=await db.loadImage('logo'); if(l) logoUrl=URL.createObjectURL(l); }catch{ toast('O armazenamento deste navegador está bloqueado'); }
  paintStart(); show('start'); send(); navigator.storage?.persist?.().catch(()=>{});
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
