"""Testa a fila do notebook com Google e impressora simulados. Uso: python3 tests/notebook.py <comando do pwsh>"""
import sys,json,base64,threading,http.server,subprocess,tempfile,pathlib,time,os,shutil
root=pathlib.Path(__file__).resolve().parent.parent; log=[]; state={'jobs':[{'arquivo':'A','pedido':'p1','copias':2,'corte':'tira'},{'arquivo':'B','pedido':'p2','copias':1,'corte':'normal'}],'dropAck':1}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_POST(s):
        d=json.loads(s.rfile.read(int(s.headers['content-length']))); log.append(d); o={'ok':True}
        if d['chave']!='çhave-é-boa': o={'ok':False,'erro':'Chave incorreta'}
        elif d['acao']=='fila': o={'ok':True,'total':len(state['jobs'])}; o.update({**state['jobs'][0],'criado':int(time.time()*1000),'dados':base64.b64encode(b'foto').decode()} if state['jobs'] else {})
        elif d['acao']=='impresso':
            if state['dropAck']: state['dropAck']-=1; s.send_error(500); return
            state['jobs']=[j for j in state['jobs'] if j['arquivo']!=d['arquivo']]
        b=json.dumps(o).encode(); s.send_response(200); s.send_header('content-type','application/json'); s.send_header('content-length',str(len(b))); s.end_headers(); s.wfile.write(b)
srv=http.server.HTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
with tempfile.TemporaryDirectory() as t:
    shutil.copy(root/'notebook/impressao.ps1',t); drv=pathlib.Path(t)/'t.ps1'
    drv.write_text(f'''$env:CABINE_TESTE='1'; . "{t}/impressao.ps1"
$script:cfg=[pscustomobject]@{{endereco='http://127.0.0.1:{srv.server_port}/';chave='çhave-é-boa';normal='N';tira='T'}}
$script:feitos=New-Object 'System.Collections.Generic.HashSet[string]'; $script:falha=1
function Imprimir-Foto([byte[]]$d,$imp){{ if($script:falha){{$script:falha=0; throw 'sem papel'}}; Write-Output "PRINT $imp $($d.Length)" | Out-Host }}
foreach($k in 1..6){{ try{{ $r=Atender-Fila; Out-Host -InputObject "R $r" }}catch{{ Out-Host -InputObject "ERRO $($_.Exception.Message)" }} }}
$script:cfg.chave='x'; try{{ Atender-Fila }}catch{{ Out-Host -InputObject "ERRO $($_.Exception.Message)" }}''',encoding='utf-8-sig')
    o=subprocess.run(sys.argv[1:]+['-NoProfile','-File',str(drv)],capture_output=True,text=True,env={**os.environ,'DOTNET_SYSTEM_GLOBALIZATION_INVARIANT':'1'}); print(o.stdout,o.stderr)
    P=[l for l in o.stdout.splitlines() if l.startswith('PRINT')]
    assert P==['PRINT T 4','PRINT T 4','PRINT N 4'],P; assert not state['jobs'] and 'sem papel' in o.stdout and 'Chave incorreta' in o.stdout; print('OK')
