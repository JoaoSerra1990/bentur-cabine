/**
 * Galeria da Cabine Bentur no Google Drive.
 * Roda na SUA conta Google. O app envia as fotos para cá e cada evento ganha uma pasta com link.
 *
 * 1. Troque a CHAVE por uma senha longa só sua (a mesma vai no app).
 * 2. PASTA: cole o link da pasta do Drive, ou deixe vazio para criar "Cabine Bentur".
 * 3. Implantar > Nova implantação > App da Web > Executar como: Eu > Quem tem acesso: Qualquer pessoa.
 */
const CHAVE = 'TROQUE-AQUI';
const PASTA = '';

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (CHAVE === 'TROQUE-AQUI' || CHAVE.length < 10) return sai({ ok: false, erro: 'Troque a CHAVE no script por uma senha com 10 letras ou mais' });
    if (d.chave !== CHAVE) return sai({ ok: false, erro: 'Chave incorreta' });
    if (d.acao === 'evento') return sai(evento(d));
    if (d.acao === 'foto') return sai(foto(d));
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
