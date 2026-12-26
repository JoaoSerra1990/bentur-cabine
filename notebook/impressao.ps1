# Impressão da Cabine Bentur: busca as fotos na fila do Google Drive e imprime neste notebook.
param([switch]$Configurar)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$ArqCfg = Join-Path $PSScriptRoot 'configuracao.json'
$ArqFeitos = Join-Path $PSScriptRoot 'impressos.txt'

function Pedir($corpo) {
  $bytes = [Text.Encoding]::UTF8.GetBytes(($corpo | ConvertTo-Json -Compress))
  $r = Invoke-RestMethod -Uri $script:cfg.endereco -Method Post -Body $bytes -ContentType 'text/plain;charset=utf-8' -TimeoutSec 60
  if ($r -is [string] -or $null -eq $r.ok) { throw 'O Google não aceitou. Confira se o script está liberado para "Qualquer pessoa".' }
  if (-not $r.ok) { throw $r.erro }
  return $r
}
function Escolher-Impressora($nomes, $texto) {
  Write-Host ''; Write-Host $texto -ForegroundColor Yellow
  for ($i = 0; $i -lt $nomes.Count; $i++) { Write-Host "  $($i + 1). $($nomes[$i])" }
  do { $n = 0; $ok = [int]::TryParse((Read-Host 'Número'), [ref]$n) } until ($ok -and $n -ge 1 -and $n -le $nomes.Count)
  return $nomes[$n - 1]
}
function Fazer-Configuracao {
  Write-Host 'Primeira configuração' -ForegroundColor Cyan
  do { $u = (Read-Host 'Cole o endereço do script do Google (termina em /exec)').Trim() } until ($u -match '^https://script\.google\.com/macros/s/[\w-]+/exec$')
  $c = (Read-Host 'Cole a chave do script').Trim()
  $nomes = @([Drawing.Printing.PrinterSettings]::InstalledPrinters)
  if ($nomes.Count -eq 0) { throw 'Nenhuma impressora instalada neste computador.' }
  $normal = Escolher-Impressora $nomes 'Qual impressora usar para 10x15 e Polaroid (SEM corte)?'
  $tira = Escolher-Impressora $nomes 'Qual impressora usar para as tirinhas (COM corte de 2 polegadas ligado)?'
  $script:cfg = [pscustomobject]@{ endereco = $u; chave = $c; normal = $normal; tira = $tira }
  $script:cfg | ConvertTo-Json | Set-Content -Path $ArqCfg -Encoding UTF8
}
function Imprimir-Foto([byte[]]$dados, $impressora) {
  $ms = New-Object IO.MemoryStream(, $dados)
  $img = [Drawing.Image]::FromStream($ms)
  $doc = New-Object Drawing.Printing.PrintDocument
  try {
    $doc.PrinterSettings.PrinterName = $impressora
    if (-not $doc.PrinterSettings.IsValid) { throw "Impressora não encontrada: $impressora" }
    $doc.DocumentName = 'Cabine Bentur'
    $doc.PrintController = New-Object Drawing.Printing.StandardPrintController
    $doc.add_PrintPage({
      param($quem, $e)
      $p = $e.PageBounds
      # vira a foto se o papel estiver no outro sentido
      if (($img.Width -gt $img.Height) -ne ($p.Width -gt $p.Height)) { $img.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone) }
      $esc = [Math]::Max($p.Width / $img.Width, $p.Height / $img.Height)
      $w = $img.Width * $esc; $h = $img.Height * $esc
      $x = ($p.Width - $w) / 2 - $e.PageSettings.HardMarginX; $y = ($p.Height - $h) / 2 - $e.PageSettings.HardMarginY
      $e.Graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $e.Graphics.DrawImage($img, [Drawing.RectangleF]::new($x, $y, $w, $h))
      $e.HasMorePages = $false
    }.GetNewClosure())
    $doc.Print()
  } finally { $doc.Dispose(); $img.Dispose(); $ms.Dispose() }
}
function Atender-Fila {
  $r = Pedir @{ chave = $script:cfg.chave; acao = 'fila' }
  if ($r.total -eq 0) { return $false }
  if (-not $script:feitos.Contains([string]$r.pedido)) {
    $idade = ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - [long]$r.criado) / 60000
    if ($idade -gt 720) { Write-Host 'Pedido antigo descartado (mais de 12 horas).' -ForegroundColor DarkYellow }
    else {
      $imp = if ($r.corte -eq 'tira') { $script:cfg.tira } else { $script:cfg.normal }
      $dados = [Convert]::FromBase64String($r.dados)
      for ($i = 1; $i -le $r.copias; $i++) {
        Imprimir-Foto $dados $imp
        # anota assim que a primeira sai: se a internet cair agora, o pedido não repete
        if ($i -eq 1) { [void]$script:feitos.Add([string]$r.pedido); Add-Content -Path $ArqFeitos -Value $r.pedido }
      }
      Write-Host "$(Get-Date -Format 'HH:mm:ss')  $($r.copias) cópia(s) para $imp" -ForegroundColor Green
    }
  }
  [void](Pedir @{ chave = $script:cfg.chave; acao = 'impresso'; arquivo = $r.arquivo })
  return $true
}

if ($env:CABINE_TESTE) { return } # usado só pelos testes automáticos
Add-Type -AssemblyName System.Drawing
try {
  if ($Configurar -or -not (Test-Path $ArqCfg)) { Fazer-Configuracao } else { $script:cfg = Get-Content $ArqCfg -Raw -Encoding UTF8 | ConvertFrom-Json }
} catch { Write-Host $_.Exception.Message -ForegroundColor Red; Read-Host 'Enter para fechar'; exit 1 }
$script:feitos = New-Object 'System.Collections.Generic.HashSet[string]'
if (Test-Path $ArqFeitos) { Get-Content $ArqFeitos | ForEach-Object { [void]$script:feitos.Add($_) } }
Write-Host ''; Write-Host 'Impressão da Cabine Bentur ligada. Deixe esta janela aberta.' -ForegroundColor Cyan
Write-Host "  10x15 e Polaroid: $($script:cfg.normal)"; Write-Host "  Tirinhas: $($script:cfg.tira)"; Write-Host ''
while ($true) {
  try { $tem = Atender-Fila; if (-not $tem) { Start-Sleep -Seconds 4 } }
  catch { Write-Host "$(Get-Date -Format 'HH:mm:ss')  $($_.Exception.Message) Tentando de novo..." -ForegroundColor Red; Start-Sleep -Seconds 8 }
}
