# Cabine Bentur

Cabine de fotos para eventos. Roda no navegador do Android, iPhone e iPad, instala na tela inicial e funciona sem internet depois da primeira abertura.

## O que já faz
- Tela inicial com nome, frase, cor e logo do evento
- 4 modelos a 300 dpi: 1 foto em pé, 1 foto deitada, 4 fotos e 2 tiras de 3 fotos
- Moldura em PNG transparente
- Contagem regressiva, refazer, cópias com limite, envio e impressão
- Senha simples do operador (evita toque acidental; não é proteção forte)
- Fotos guardadas só no aparelho, com opção de baixar e apagar todas

## Publicar
GitHub → Settings → Pages → Deploy from a branch → `main` / root. A câmera exige `https://`.
A cada publicação, mude `VERSION` em `sw.js`; sem isso o aparelho continua com a versão antiga.

## Imprimir
O app usa a impressão do próprio sistema: aparece qualquer impressora que o aparelho enxergue. Escolha papel 10×15 e sem margem.
Nas tiras, a folha 10×15 traz duas iguais; o corte ao meio depende da impressora ou da guilhotina.

## Testar
`pip install playwright pillow && playwright install chromium && python3 tests/smoke.py`

## Antes do primeiro evento
1. Testar câmera, impressão e modo avião no aparelho que vai para a festa.
2. Fazer umas 50 fotos seguidas.
3. Baixar as fotos ao fim de cada evento; limpar os dados do navegador apaga tudo.

## Próximas etapas
1. Galeria on-line por evento com QR code
2. Vídeo, GIF e bumerangue
3. Giro 360° com câmera lenta (exige app nativo)
4. Lojas App Store e Google Play
