// Tudo fica no aparelho (IndexedDB). Nada é enviado para servidor.
// As imagens são gravadas como ArrayBuffer: é o formato mais confiável no Safari.
let dbp;
const open=()=>dbp??=new Promise((ok,no)=>{ const r=indexedDB.open('cabine',1);
  r.onupgradeneeded=()=>{ r.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true}); r.result.createObjectStore('kv'); };
  r.onsuccess=()=>{ r.result.onclose=()=>dbp=null; ok(r.result); }; r.onerror=()=>{ dbp=null; no(r.error); }; });
async function run(store,mode,fn){ const db=await open(); return new Promise((ok,no)=>{ const t=db.transaction(store,mode), q=fn(t.objectStore(store));
  t.oncomplete=()=>ok(q.result); t.onerror=t.onabort=()=>no(t.error||new Error('Falha ao gravar')); }); }
const toBlob=r=>new Blob([r.data],{type:r.type});
export const get=k=>run('kv','readonly',s=>s.get(k));
export const set=(k,v)=>run('kv','readwrite',s=>s.put(v,k));
export const saveImage=async(k,b)=>b?set(k,{data:await b.arrayBuffer(),type:b.type}):set(k,null);
export const loadImage=async k=>{ const r=await get(k); return r?toBlob(r):null; };
export async function addPhoto(blob,print=true){ const data=await blob.arrayBuffer(); return run('photos','readwrite',s=>s.add({data,type:blob.type,print,at:Date.now()})); }
export const countPhotos=()=>run('photos','readonly',s=>s.count());
export const photoIds=()=>run('photos','readonly',s=>s.getAllKeys());
export const getPhoto=async id=>{ const r=await run('photos','readonly',s=>s.get(id)); return r&&{id,at:r.at,print:r.print,blob:toBlob(r)}; };
export const wipePhotos=()=>run('photos','readwrite',s=>s.clear());
