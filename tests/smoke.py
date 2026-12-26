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
    size={'one':(1200,1800),'wide':(1800,1200),'four':(1200,1800),'strip':(1200,1800)}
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
    g.click('#openSetup'); g.fill('#dlgInput','4321'); g.click('#dlgYes'); g.wait_for_selector('#setup:not([hidden])'); g.select_option('[name=layout]','one')
    m=Image.new('RGBA',(1200,1800),(0,0,0,0)); m.paste((0,120,80,255),(0,1500,1200,1800)); f=io.BytesIO(); m.save(f,'PNG')
    g.set_input_files('#frameFile',{'name':'m.png','mimeType':'image/png','buffer':f.getvalue()}); g.wait_for_timeout(500); assert g.inner_text('#total')=='4'
    g.click('#closeSetup'); g.wait_for_function('navigator.serviceWorker.controller'); 
    # sem internet: recarrega, mantém configuração e moldura, fotografa
    srv.shutdown(); srv.server_close(); g.reload(); g.wait_for_selector('#go'); assert g.inner_text('#startTitle')=='Formatura da Ação'
    g.click('#go'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300); shot('review-frame')
    px=g.evaluate("()=>{const c=document.createElement('canvas');c.width=1200;c.height=1800;const x=c.getContext('2d');x.drawImage(result,0,0);return [...x.getImageData(600,1650,1,1).data]}"); assert abs(px[1]-120)<6,px
    # cancelar no meio
    g.click('#again'); g.wait_for_timeout(1200); g.click('#cancel'); g.wait_for_timeout(4500); assert g.locator('#start').is_visible()
    # celular pequeno
    g.set_viewport_size({'width':375,'height':667}); shot('phone-start'); g.click('#go'); g.wait_for_selector('#review:not([hidden])',timeout=20000); g.wait_for_timeout(300); shot('phone-review')
    assert not errs,errs; print('OK'); b.close()
