# Cabine Bentur

Cabine de fotos para eventos. Roda no navegador do Android, iPhone e iPad, instala na tela inicial e funciona sem internet depois da primeira abertura.

## O que já faz
- Tela inicial com nome, frase, cor e logo do evento
- Modelos: 10×15 com 1 foto, 15×10 com 2 Polaroids, tirinhas de 3 ou 4 poses e story digital (sem impressão)
- Editor dos quadros: arrastar, redimensionar, numerar, duplicar e desfazer. Quadros com o mesmo número repetem a mesma foto
- Uma moldura por modelo, na frente ou atrás das fotos
- Segundos antes da primeira foto e entre uma e outra, refazer, cópias com limite, envio e impressão
- Senha simples do operador (evita toque acidental; não é proteção forte)
- Fotos guardadas só no aparelho, com opção de baixar e apagar todas

## Publicar
GitHub → Settings → Pages → Deploy from a branch → `main` / root. A câmera exige `https://`.
A cada publicação, mude `VERSION` em `sw.js`; sem isso o aparelho continua com a versão antiga.

## Imprimir
O app usa a impressão do próprio sistema: aparece qualquer impressora que o aparelho enxergue. Escolha papel 10×15 e sem margem.
O corte ao meio é uma opção da impressora (na DNP, do driver ou da ponte Wi-Fi), não do app.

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
