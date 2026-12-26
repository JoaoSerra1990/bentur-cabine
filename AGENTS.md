# Regras para as IAs deste projeto

- **Claude constrói.** Trabalha em uma branch e abre um pull request por etapa.
- **ChatGPT/Codex revisa.** Não reescreve o código. Comenta no pull request.
- **João Victor decide** o que entra em `main`.

## Code Review Rules
No máximo 5 problemas reais, do mais grave ao menos grave: arquivo e linha, o que acontece na festa e a correção em uma frase. Sem comentários de estilo. Se estiver certo, diga isso.
Prioridade: perda de foto, travamento, falha sem internet, impressão errada, privacidade dos convidados.

## Regras do código
- `notebook/impressao.ps1` precisa rodar no Windows PowerShell 5.1 e ficar salvo em UTF-8 com BOM.
- HTML, CSS e JavaScript puros, sem etapa de build e sem dependências externas (`vendor-qrcode.js` é a biblioteca MIT qrcode-generator, copiada sem alterações).
- Precisa funcionar no Safari do iPhone/iPad e no Chrome do Android.
- Textos em português, curtos e com acentuação correta.
- Salvar a foto no aparelho antes de mostrar imprimir ou enviar.
- Código e visual próprios: não copiar código, imagens, textos ou marca de outros apps.
- Nunca colocar no repositório senhas, chaves ou fotos de clientes.
- Rodar `python3 tests/smoke.py` antes de cada pull request.
