# Roteiro de teste do app do motoboy

Atualizado em 21/12/2026.

## O que você testa (web e celular)

Precisa de uma conta de motoboy, uma loja de teste e um pedido de teste. Marque cada passo nos dois aparelhos.
Use um aparelho por vez: a mesma conta não fica ativa em dois.

| # | Faça | Tem que acontecer | Web | Celular |
|---|---|---|---|---|
| 1 | Entrar com e-mail e senha | Abre o início, com a loja certa | [ ] | [ ] |
| 2 | Tocar em **Ficar online** | Aparece online no app e no painel da loja | [ ] | [ ] |
| 3 | No painel, enviar um pedido | A oferta aparece com ganho e mapa | [ ] | [ ] |
| 4 | Aceitar a oferta | O pedido entra na rota | [ ] | [ ] |
| 5 | Conferir os itens e tocar em **Estou saindo do estabelecimento** | Abre a escolha do navegador | [ ] | [ ] |
| 6 | Abrir o Maps ou o Waze e voltar | O app continua no mesmo pedido | [ ] | [ ] |
| 7 | Tocar em **Conferir pedido** ao chegar | Abre "Conferir & concluir" | [ ] | [ ] |
| 8 | Marcar itens, código e recebimento, e arrastar | Aparece a entrega concluída | [ ] | [ ] |
| 9 | Voltar para a loja | O painel mostra o pedido entregue | [ ] | [ ] |
| 10 | Mandar mensagem e áudio no chat | Chega na loja, e a resposta chega no app | [ ] | [ ] |
| 11 | Bloquear a tela e enviar outro pedido | O aviso chega | [ ] | [ ] |
| 12 | Desligar a internet, ligar de novo | O app volta sozinho, sem perder o pedido | [ ] | [ ] |
| 13 | Abrir **Ganhos** e **Histórico** | A entrega de teste aparece | [ ] | [ ] |
| 14 | Ficar offline | O turno encerra | [ ] | [ ] |

Se algo falhar, anote o número do passo, o aparelho e tire um print.

## Testes automáticos antes de publicar

A API é simulada: nenhum pedido real é criado.

1. `npx jest`
2. `npx tsc --noEmit` (só os arquivos de teste podem acusar falta de tipos do Jest)
3. `node scripts/web-build.cjs`
4. `node docs/validacao-web-ios/attention-flow-tests.cjs`: fluxo completo. `QA_THEME=light` ou `dark` roda um tema só.
5. Com `dist` servido em `127.0.0.1:8206`: `docs/validacao-etapa2/lote3/login-session-tests.cjs` e `docs/validacao-web-ios/link-request-tests.cjs`.
6. `node --test` nos arquivos `session-tests`, `sync-tests`, `location-tests`, `completion-tests`, `offer-push-tests` e `chat-push-tests`.

### Testes antigos que ainda falham

Procuram botões que mudaram no redesenho do chat e precisam ser reescritos:

- `docs/validacao-etapa5/browser-tests.cjs`: procura "Responder citando mensagem"; hoje a ação é "Responder".
- `docs/validacao-web-ios/chat-media-domain-tests.cjs`: o último caso usa o gravador antigo de áudio.
