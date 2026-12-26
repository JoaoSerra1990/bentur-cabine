# Cabine Bentur

Cabine de fotos para eventos. Roda no navegador do Android, iPhone e iPad, instala na tela inicial e funciona sem internet depois da primeira abertura.

## O que já faz
- Tela inicial com nome, frase, cor e logo do evento
- Modelos: 10×15 com 1 foto, 15×10 com 2 Polaroids, e tirinhas de 3 ou 4 poses. Para foto só digital, use 10×15 e desligue o botão Imprimir
- Editor dos quadros: arrastar, redimensionar, numerar, duplicar e desfazer. Quadros com o mesmo número repetem a mesma foto
- Uma moldura por modelo, na frente ou atrás das fotos
- Segundos antes da primeira foto e entre uma e outra, refazer, cópias com limite, envio e impressão
- Senha simples do operador (evita toque acidental; não é proteção forte)
- QR code geral do evento na tela inicial e em plaquinha 10×15
- Galeria no Google Drive do operador, com fila para quando faltar internet
- Fotos guardadas no aparelho, com opção de baixar e apagar todas

## Publicar
GitHub → Settings → Pages → Deploy from a branch → `main` / root. A câmera exige `https://`.
A cada publicação, mude `VERSION` em `sw.js`; sem isso o aparelho continua com a versão antiga.

## Ligar a galeria no Google Drive (uma vez só, de preferência no computador)
1. Abra script.google.com, crie um projeto e cole o conteúdo de `google/Codigo.gs`.
2. Execute `mostrarLigacao` e autorize. A chave aparece no registro de execução. Nunca coloque a chave neste repositório.
3. Implantar → Nova implantação → App da Web. Executar como: **Eu**. Quem tem acesso: **Qualquer pessoa**.
4. No app e no notebook, cole o endereço que termina em `/exec` e a chave.
5. Em cada evento, toque em **Criar galeria no Drive**.

As fotos sobem com o app aberto. Quem tem o link ou o QR code vê todas as fotos do evento.

## Imprimir
O app usa a impressão do próprio sistema: aparece qualquer impressora que o aparelho enxergue. Escolha papel 10×15 e sem margem.
O corte ao meio é uma opção da impressora (na DNP, do driver ou da ponte Wi-Fi), não do app.

### Pelo notebook ligado na impressora (Windows)
1. Instale o driver da DNP. Deixe a impressora em papel 6x4, sem corte.
2. Adicione a mesma impressora outra vez, com outro nome, e ligue nela o corte de 2 polegadas (*2inch cut*). Ela será usada nas tirinhas.
3. Copie a pasta `notebook` para o computador e abra `Ligar impressao.bat`. Na primeira vez, cole o endereço e a chave do script e escolha as duas impressoras.
4. No app, em **Imprimir por**, escolha **Notebook ligado na impressora**.

O pedido passa pela internet (Google Drive), então os dois aparelhos precisam de internet, mas não precisam estar no mesmo Wi-Fi. Sem internet, este modo não imprime.

## Testar
`pip install playwright pillow && playwright install chromium && python3 tests/smoke.py`

## Antes do primeiro evento
1. Testar câmera, impressão e modo avião no aparelho que vai para a festa.
2. Fazer umas 50 fotos seguidas.
3. Baixar as fotos ao fim de cada evento; limpar os dados do navegador apaga tudo.

## Próximas etapas
1. Vídeo, GIF e bumerangue
2. Giro 360° com câmera lenta (exige app nativo)
3. Lojas App Store e Google Play
