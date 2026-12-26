"""Teste de ponta a ponta com câmera simulada. Uso: python3 tests/smoke.py [pasta-de-prints]"""
import sys, io, threading, functools, http.server, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent.parent; out=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else None
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(root))); threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    c=b.new_context(viewport={'width':820,'height':1180},permissions=['camera']); g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)))
    g.add_init_script("window.prints=0;window.print=()=>{window.prints++}")
    shot=lambda n: out and g.screenshot(path=str(out/f'{n}.png'))
    g.goto(url); g.wait_for_selector('#go'); g.click('#openSetup')
    g.fill('[name=title]','Formatura da Ação'); g.fill('[name=sub]','26 de dezembro de 2026'); g.fill('[name=pin]','4321'); g.locator('[name=pin]').blur(); g.wait_for_timeout(400); shot('setup')
    size={'full':(1200,1800),'polaroid':(1800,1200),'strip3':(1200,1800),'strip4':(1200,1800)}
    for i,(k,wh) in enumerate(size.items()):
        if i: g.click('#openSetup'); g.fill('#dlgInput','4321'); g.click('#dlgYes'); g.wait_for_selector('#setup:not([hidden])')
        g.select_option('[name=layout]',k); g.click('#closeSetup'); g.wait_for_selector('#start:not([hidden])')
        if not i: shot('start')
        g.click('#go'); g.wait_for_timeout(1500)
        if not i: shot('capture')
        g.wait_for_selector('#review:not([hidden])',timeout=40000); g.wait_for_timeout(300); shot('review-'+k)
        assert g.evaluate("[result.naturalWidth,result.naturalHeight]")==list(wh),k
        if not i:
            g.click('#more'); g.click('#print'); g.wait_for_function('window.prints===1'); assert g.locator('#sheet img').count()==2
            g.locator('#sheet').evaluate('e=>0'); pdf=g.pdf(prefer_css_page_size=True); assert pdf.count(b'/Type /Page\n')==2, 'cópias viraram mais folhas'
            if out: (out/'print.pdf').write_bytes(pdf)
        g.click('#done')
    # senha errada não entra
    g.click('#openSetup'); g.fill('#dlgInput','0000'); g.click('#dlgYes'); g.wait_for_timeout(300); assert g.locator('#start').is_visible()
    # moldura transparente
    g.click('#openSetup'); g.fill('#dlgInput','4321'); g.click('#dlgYes'); g.wait_for_selector('#setup:not([hidden])'); g.select_option('[name=layout]','full')
    m=Image.new('RGBA',(1200,1800),(0,0,0,0)); m.paste((0,120,80,255),(0,1500,1200,1800)); f=io.BytesIO(); m.save(f,'PNG')
    g.set_input_files('#frameFile',{'name':'m.png','mimeType':'image/png','buffer':f.getvalue()}); g.wait_for_timeout(500); assert g.inner_text('#total')=='4'
    # editor: arrastar, redimensionar, duplicar, numerar, desfazer, repetir metade
    g.select_option('[name=layout]','polaroid'); g.wait_for_timeout(300); g.click('#openEditor'); g.wait_for_selector('.box.sel'); shot('editor')
    val=lambda k:int(g.input_value('#ed_'+k)); bb=g.locator('.box').first.bounding_box(); x0,y0,w0=val('x'),val('y'),val('w')
    g.mouse.move(bb['x']+80,bb['y']+80); g.mouse.down(); g.mouse.move(bb['x']+90,bb['y']+140,steps=5); g.mouse.up(); assert val('y')>y0+50,(y0,val('y'))
    h=g.locator('.box.sel i').bounding_box(); g.mouse.move(h['x']+20,h['y']+20); g.mouse.down(); g.mouse.move(h['x']-60,h['y']-60,steps=5); g.mouse.up(); assert val('w')<w0-80
    g.click('#edUndo'); g.click('#edUndo'); assert (val('x'),val('y'),val('w'))==(x0,y0,w0)
    g.click('#edMirror'); assert g.locator('.box').count()==2 and '1 pose ' in g.inner_text('#edInfo')
    g.click('#edDup'); g.click('#edPoseMore'); assert '2 poses' in g.inner_text('#edInfo') and g.locator('.box').count()==3
    g.click('#edDel'); g.fill('#ed_w','600'); g.locator('#ed_w').blur(); g.click('#edMirror'); g.click('#edDone'); g.wait_for_selector('#setup:not([hidden])')
    g.click('#openEditor'); g.wait_for_selector('.box.sel'); assert val('w')==600; g.click('#edDone')
    # pose repetida: as duas metades saem idênticas; intervalo entre poses é respeitado
    g.select_option('[name=layout]','strip3'); g.fill('[name=seconds]','1'); g.fill('[name=gap]','2'); g.locator('[name=gap]').blur(); g.wait_for_timeout(300); g.click('#closeSetup')
    g.evaluate("()=>{window.T=[];new MutationObserver(()=>T.push([shotInfo.textContent,performance.now()])).observe(shotInfo,{childList:true})}")
    g.click('#go'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300)
    T=dict(g.evaluate('T')); gap=T['Foto 3 de 3']-T['Foto 2 de 3']; assert 1900<gap<2400,gap
    d=g.evaluate("()=>{const c=document.createElement('canvas');c.width=1200;c.height=1800;const x=c.getContext('2d');x.drawImage(result,0,0);const a=x.getImageData(60,80,480,1300).data,b=x.getImageData(660,80,480,1300).data;let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m}"); assert d<60,d
    g.click('#done'); g.click('#openSetup'); g.fill('#dlgInput','4321'); g.click('#dlgYes'); g.wait_for_selector('#setup:not([hidden])'); g.select_option('[name=layout]','full'); g.wait_for_timeout(300)
    g.click('#closeSetup'); g.wait_for_function('navigator.serviceWorker.controller'); 
    # sem internet: recarrega, mantém configuração e moldura, fotografa
    srv.shutdown(); srv.server_close(); g.reload(); g.wait_for_selector('#go'); assert g.inner_text('#startTitle')=='Formatura da Ação'
    g.click('#go'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300); shot('review-frame')
    px=g.evaluate("()=>{const c=document.createElement('canvas');c.width=1200;c.height=1800;const x=c.getContext('2d');x.drawImage(result,0,0);return [...x.getImageData(600,1650,1,1).data]}"); assert abs(px[1]-120)<6,px
    # cancelar no meio
    g.click('#again'); g.wait_for_timeout(1200); g.click('#cancel'); g.wait_for_timeout(4500); assert g.locator('#start').is_visible()
    # galeria no Drive (script do Google simulado): cria, envia, refaz sem publicar, fila sem internet
    import json,re,base64,cv2,numpy as np
    sent=[]; net=[True]
    def google(r):
        if not net[0]: return r.abort()
        d=json.loads(r.request.post_data); sent.append(d); ok=d['chave']=='chave-de-teste'
        r.fulfill(status=200,headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps({'ok':ok,'erro':'' if ok else 'Chave incorreta','id':'EV1','url':'https://drive.google.com/drive/folders/EV1'}))
    c.route(re.compile('https://script.google.com/.*'),google)
    def setup(): g.click('#openSetup'); g.fill('#dlgInput','4321'); g.click('#dlgYes'); g.wait_for_selector('#setup:not([hidden])'); g.wait_for_timeout(300)
    def put(n,v): g.fill(f'[name={n}]',v); g.locator(f'[name={n}]').blur(); g.wait_for_timeout(250)
    fotos=lambda:[d for d in sent if d['acao']=='foto']
    setup(); assert g.locator('#printQr').is_hidden(); put('gallery','https://script.google.com/macros/s/ABC-1/exec'); assert g.input_value('[name=gallery]')=='' and g.input_value('[name=sendUrl]').endswith('ABC-1/exec'); put('sendKey','errada'); g.click('#makeGallery'); g.wait_for_timeout(400); assert g.input_value('[name=gallery]')==''
    put('sendKey','chave-de-teste'); g.click('#makeGallery'); g.wait_for_function("document.querySelector('[name=gallery]').value.includes('EV1')"); g.wait_for_timeout(300); assert sent[-1]['nome'].startswith('Formatura da Ação '); g.locator('#printQr').scroll_into_view_if_needed(); shot('gallery')
    g.click('#printQr'); g.wait_for_timeout(500); card=g.evaluate("async()=>{const b=await(await fetch(document.querySelector('#sheet img').src)).arrayBuffer();let s='';new Uint8Array(b).forEach(v=>s+=String.fromCharCode(v));return btoa(s)}")
    im=cv2.imdecode(np.frombuffer(base64.b64decode(card),np.uint8),1); assert cv2.QRCodeDetector().detectAndDecode(im)[0]=='https://drive.google.com/drive/folders/EV1'
    if out: cv2.imwrite(str(out/'card.png'),im)
    g.click('#closeSetup'); g.wait_for_timeout(200); shot('start-qr'); assert g.locator('#startQr').is_visible()
    def foto(): g.click('#go'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300)
    foto(); assert not fotos(); g.click('#again'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300); g.click('#done'); g.wait_for_timeout(800); assert len(fotos())==1,len(fotos())
    assert Image.open(io.BytesIO(base64.b64decode(fotos()[0]['dados']))).size==(1200,1800) and fotos()[0]['evento']=='EV1'
    net[0]=False; foto(); g.click('#done'); g.wait_for_timeout(500); assert len(fotos())==1; g.reload(); g.wait_for_timeout(600); setup(); assert '1 foto(s) esperando' in g.inner_text('#galleryState'); 
    net[0]=True; g.evaluate("dispatchEvent(new Event('online'))"); g.wait_for_timeout(900); assert len(fotos())==2 and 'esperando' not in g.inner_text('#galleryState')
    # impressão pelo notebook: mesmo pedido ao repetir após falha
    prints=lambda:[d for d in sent if d['acao']=='imprimir']
    g.select_option('[name=layout]','strip3'); g.select_option('[name=printVia]','notebook'); g.wait_for_timeout(300); g.click('#closeSetup'); foto(); net[0]=False; g.click('#print'); g.wait_for_timeout(400); assert not prints()
    old=g.evaluate('window.prints'); net[0]=True; g.click('#more'); g.click('#print'); g.wait_for_timeout(600); assert len(prints())==1 and prints()[0]['corte'] is True and prints()[0]['copias']==2 and g.evaluate('window.prints')==old
    g.click('#done'); g.wait_for_timeout(500); setup(); g.select_option('[name=layout]','full'); g.select_option('[name=printVia]','device'); g.wait_for_timeout(300); base=len(fotos())
    put('title','Outro cliente'); assert g.input_value('[name=gallery]')==''; g.click('#closeSetup'); assert g.locator('#startQr').is_hidden(); foto(); g.click('#done'); g.wait_for_timeout(500); assert len(fotos())==base
    # celular pequeno
    g.set_viewport_size({'width':390,'height':760}); g.click('#openSetup'); g.fill('#dlgInput','4321'); g.click('#dlgYes'); g.wait_for_selector('#setup:not([hidden])'); g.select_option('[name=layout]','strip4'); g.wait_for_timeout(300); g.click('#openEditor'); g.wait_for_timeout(400); shot('phone-editor'); g.click('#edDone'); g.select_option('[name=layout]','full'); g.wait_for_timeout(300); g.click('#closeSetup')
    g.set_viewport_size({'width':375,'height':667}); shot('phone-start'); g.click('#go'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300); shot('phone-review')
    assert not errs,errs; print('OK'); b.close()
