// Testa google/Codigo.gs com o Google simulado. Uso: node tests/google.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let n=0; const props={},cache={},logs=[];
const lista=a=>{let i=0;return{hasNext:()=>i<a.length,next:()=>a[i++]}};
class Pasta{constructor(nome,pai){this.nome=nome;this.pai=pai;this.id='id'+(++n);this.p=[];this.f=[]}getId(){return this.id}getUrl(){return'https://drive.google.com/drive/folders/'+this.id}getParents(){return lista(this.pai?[this.pai]:[])}
 getFoldersByName(x){return lista(this.p.filter(q=>q.nome===x))}createFolder(x){const q=new Pasta(x,this);this.p.push(q);return q}setSharing(a,b){this.pub=[a,b]}
 createFile(b){const s=this,f={id:'f'+(++n),nome:b.nome,getId(){return this.id},getName(){return this.nome},getBlob:()=>b,setTrashed(){s.f=s.f.filter(x=>x!==f)}};s.f.push(f);return f}getFiles(){return lista([...this.f])}getFilesByName(x){return lista(this.f.filter(q=>q.nome===x))}}
const drive=new Pasta('Meu Drive'),todas=p=>[p,...p.p.flatMap(todas)];
const ctx=vm.createContext({DriveApp:{getRootFolder:()=>drive,createFolder:x=>drive.createFolder(x),getFolderById:i=>todas(drive).find(p=>p.id===i),Access:{ANYONE_WITH_LINK:'L'},Permission:{VIEW:'V'}},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Logger:{log:x=>logs.push(x)},
 ContentService:{MimeType:{JSON:'j'},createTextOutput:t=>({t,setMimeType(){return this}})},Utilities:{getUuid:()=>'aaaa-bbbb-cccc',base64Decode:x=>[...Buffer.from(x,'base64')],base64Encode:x=>Buffer.from(x).toString('base64'),newBlob:(d,t,nome)=>({nome,getBytes:()=>d})}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../google/Codigo.gs'),'utf8'),ctx);
const post=d=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(d)}}).t);
ctx.mostrarLigacao(); const chave=props.CHAVE; assert(chave&&logs.join().includes(chave)); assert.equal(drive.p.length,2);
assert.equal(post({chave:'x',acao:'fila'}).ok,false); assert.equal(post({acao:'fila'}).ok,false);
const ev=post({chave,acao:'evento',nome:'Festa 26-12-2026'}); assert(ev.ok); assert.equal(post({chave,acao:'evento',nome:'Festa 26-12-2026'}).id,ev.id);
const pasta=todas(drive).find(p=>p.id===ev.id); assert.deepEqual([...pasta.pub],['L','V']); assert(!drive.p.some(p=>p.pub));
for(let i=0;i<2;i++) assert(post({chave,acao:'foto',evento:ev.id,arquivo:'foto-a-1.jpg',dados:'Zm90bw=='}).ok); assert.equal(pasta.f.length,1);
assert.equal(post({chave,acao:'foto',evento:drive.id,arquivo:'a.jpg',dados:''}).ok,false);
for(let i=0;i<2;i++) assert(post({chave,acao:'imprimir',id:'p1',copias:2,corte:true,dados:'Zm90bw=='}).ok);
const q=post({chave,acao:'fila'}); assert.equal(q.total,1); assert.equal(q.pedido,'p1'); assert.equal(q.copias,2); assert.equal(q.corte,'tira'); assert.equal(q.dados,'Zm90bw==');
post({chave,acao:'impresso',arquivo:q.arquivo}); assert.equal(post({chave,acao:'fila'}).total,0); console.log('OK');
