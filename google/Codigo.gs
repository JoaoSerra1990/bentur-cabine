/**
 * Galeria e impressão da Cabine Bentur no Google Drive.
 * Roda na SUA conta Google. O app envia as fotos para cá e cada evento ganha uma pasta com link.
 *
 * 1. Execute mostrarLigacao uma vez e autorize. Ela cria as pastas e a chave.
 * 2. Implantar > Nova implantação > App da Web > Executar como: Eu > Quem tem acesso: Qualquer pessoa.
 * 3. O endereço (/exec) e a chave que aparece no registro vão no app e no notebook. Não divulgue a chave.
 */
const PASTA = ''; // opcional: link de uma pasta do Drive. Vazio usa "Cabine Bentur".

function chaveSecreta() {
  const p = PropertiesService.getScriptProperties(); let c = p.getProperty('CHAVE');
  if (!c) { c = 'bentur-' + Utilities.getUuid().replace(/-/g, ''); p.setProperty('CHAVE', c); }
  return c;
}
function mostrarLigacao() {
  const r = raiz(); pastaFila();
  Logger.log('Pasta das galerias: ' + r.getUrl());
  Logger.log('Chave (cole no app e no notebook): ' + chaveSecreta());
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.chave !== chaveSecreta()) return sai({ ok: false, erro: 'Chave incorreta' });
    if (d.acao === 'evento') return sai(evento(d));
    if (d.acao === 'foto') return sai(foto(d));
    if (d.acao === 'imprimir') return sai(imprimir(d));
    if (d.acao === 'fila') return sai(fila());
    if (d.acao === 'impresso') return sai(impresso(d));
    return sai({ ok: false, erro: 'Pedido desconhecido' });
  } catch (err) { return sai({ ok: false, erro: String(err.message || err) }); }
}
function doGet() { return ContentService.createTextOutput('Galeria da Cabine Bentur no ar.'); }
function sai(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function raiz() {
  const m = PASTA.match(/[-\w]{25,}/);
  if (m) return DriveApp.getFolderById(m[0]);
  const it = DriveApp.getRootFolder().getFoldersByName('Cabine Bentur');
  return it.hasNext() ? it.next() : DriveApp.createFolder('Cabine Bentur');
}
function evento(d) {
  const nome = String(d.nome || '').trim().slice(0, 80);
  if (!nome) return { ok: false, erro: 'Falta o nome do evento' };
  const trava = LockService.getScriptLock(); trava.waitLock(20000);
  try {
    const r = raiz(), it = r.getFoldersByName(nome), p = it.hasNext() ? it.next() : r.createFolder(nome);
    // quem tem o link (ou o QR code) vê as fotos, mas não altera nada
    p.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return { ok: true, id: p.getId(), url: p.getUrl() };
  } finally { trava.releaseLock(); }
}
function foto(d) {
  const p = DriveApp.getFolderById(d.evento), pais = p.getParents();
  if (!pais.hasNext() || pais.next().getId() !== raiz().getId()) return { ok: false, erro: 'Esse evento não é da cabine' };
  const nome = String(d.arquivo).replace(/[^\w.-]/g, '_').slice(0, 80);
  if (!p.getFilesByName(nome).hasNext()) p.createFile(Utilities.newBlob(Utilities.base64Decode(d.dados), 'image/jpeg', nome));
  return { ok: true };
}

// ---------- fila de impressão: o app põe, o notebook busca, imprime e avisa ----------
// Fica numa pasta particular, fora da pasta das galerias.
function pastaFila() {
  const nome = 'Cabine Bentur - Fila de impressão', it = DriveApp.getRootFolder().getFoldersByName(nome);
  return it.hasNext() ? it.next() : DriveApp.createFolder(nome);
}
function imprimir(d) {
  const id = String(d.id).replace(/[^\w]/g, '').slice(0, 40), copias = Math.min(10, Math.max(1, parseInt(d.copias, 10) || 1)), corte = d.corte ? 'tira' : 'normal';
  if (!id) return { ok: false, erro: 'Falta o número do pedido' };
  const trava = LockService.getScriptLock(); trava.waitLock(20000);
  try {
    // o mesmo pedido repetido (internet instável) não imprime duas vezes
    const cache = CacheService.getScriptCache(); if (cache.get('p' + id)) return { ok: true };
    pastaFila().createFile(Utilities.newBlob(Utilities.base64Decode(d.dados), 'image/jpeg', [Date.now(), id, copias, corte].join('_') + '.jpg'));
    cache.put('p' + id, '1', 21600); return { ok: true };
  } finally { trava.releaseLock(); }
}
function fila() {
  const it = pastaFila().getFiles(); let f = null, total = 0;
  while (it.hasNext()) { const x = it.next(); total++; if (!f || x.getName() < f.getName()) f = x; }
  if (!f) return { ok: true, total: 0 };
  const p = f.getName().replace('.jpg', '').split('_');
  return { ok: true, total: total, arquivo: f.getId(), pedido: p[1], copias: Number(p[2]), corte: p[3], criado: Number(p[0]), dados: Utilities.base64Encode(f.getBlob().getBytes()) };
}
function impresso(d) {
  const it = pastaFila().getFiles();
  while (it.hasNext()) { const f = it.next(); if (f.getId() === d.arquivo) { f.setTrashed(true); break; } }
  return { ok: true };
}
