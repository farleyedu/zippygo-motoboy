# Push web (PWA): avisos com o app fechado — 21/12/2026

Um único service worker (`public/offer-push-sw.js`) e uma única inscrição por aparelho recebem **ofertas**, **mensagens do chat** e **avisos do garçom**. Ele não intercepta `fetch` e não guarda API nem token em cache; guarda só o id da sessão operacional e a pessoa do garçom para descartar avisos alheios.

## Regra: todo push mostra uma notificação

A inscrição usa `userVisibleOnly: true`. O WebKit avisa que descumprir essa promessa faz a inscrição ser cancelada, sem dizer depois de quantos pushes ([Meet Web Push](https://webkit.org/blog/12945/meet-web-push/)). O Chrome, nesse caso, põe uma notificação genérica no lugar. Por isso nenhum caminho termina sem `showNotification`.

| Caso | O que aparece |
| --- | --- |
| Oferta válida da sessão atual | "Tem pedido novo pra você" (como antes) |
| Oferta vencida, incompleta, de outra sessão ou depois de sair | **Aviso neutro** |
| JSON ilegível | **Aviso neutro** |
| Chat da sessão atual | "Nova mensagem da equipe" / "Você foi mencionado", agrupado por conversa |
| Chat incompleto, de outra sessão ou depois de sair | **Aviso neutro** |
| Garçom de outra pessoa ou depois de sair | **Aviso neutro** |
| Chat ou garçom com o app **em foco** | O aviso real, sem som nem vibração; o app o fecha na hora (a faixa do app já avisa) |

**Aviso neutro:** título "ZippyGo", texto "Abra o app para ver as novidades.", sem som, sem vibração, sem nenhum dado (`data = { modo: 'neutro' }`), sempre com a tag `zippygo:neutro` (no máximo um na tela). O app o fecha quando fica visível. Tocar só abre o app.

Decisão do dono (21/12/2026): o aviso neutro fica na tela até o app abrir. A alternativa "mostrar e fechar logo" foi descartada porque o Chrome pode trocá-la pela notificação genérica e o comportamento no Safari não é documentado.

## Contrato do aviso de chat (Web Push)

```json
{ "modo": "chat", "chatMessageId": "uuid", "channel": "store|group|private", "threadKey": "store:5",
  "recipientSessionId": "uuid", "estabelecimentoId": "uuid", "mentioned": false, "sound": true, "vibration": true }
```

- **Sem o texto da mensagem nem o nome de quem enviou:** a mensagem pode ter endereço ou telefone de cliente, e a tela bloqueada é vista por qualquer pessoa. O aviso nativo (Expo) já é assim.
- `sound` e `vibration` já saem do servidor com as preferências e o "silenciar" do motoboy aplicados (mesma regra do canal nativo).
- Tag `chat:<threadKey>`: uma notificação por conversa. Menção repete o alerta; mensagem comum só substitui.
- Toque: com o app aberto, foca e manda `chat-notification`; fechado, abre `/?chatNotice=<json>`. Em ambos, `ChatNotices` só abre `/conversas` quando a sessão restaurada é a mesma do aviso; outra sessão ou turno encerrado descarta.
- Abrir `/conversas` fecha os avisos de chat do sistema. O servidor não envia mensagem já lida nem com mais de 5 minutos.

Servidor: [motoboyBackEnd/docs/PUSH-WEB-CHAT.md](../../motoboyBackEnd/docs/PUSH-WEB-CHAT.md).

**Ordem de publicação: web primeiro, API depois.** O service worker antigo descartaria o aviso de chat sem mostrar nada, o que no iPhone conta contra a inscrição.

## Som de oferta nova com o app aberto (Parte C)

Verificado: no web não há som próprio para oferta nova com o app aberto. O aviso local nativo é pulado no web e não existe arquivo de som de oferta (só os dois do chat). Os navegadores bloqueiam áudio antes de a pessoa tocar na página, e o iPhone é mais rígido. Como não dá para garantir, **não foi implementado**. Com o push registrado, a notificação do sistema da oferta pode tocar o som do sistema, conforme o aparelho.

## Validação

- `node --test docs/validacao-web-ios/offer-push-tests.cjs docs/validacao-web-ios/chat-push-tests.cjs`: 23 testes, todos aprovados. Cada caminho que antes não mostrava nada tem teste e verifica que nenhum dado da oferta/conversa vaza no aviso neutro.
- `node docs/validacao-web-ios/push-sw-browser-tests.cjs` (Playwright, Chrome instalado): o service worker real instala e ativa numa origem local e 13 cenários passam no motor V8, sem erros JS. Relatório `push-sw-chromium-results.json`.
- **WebKit não rodou:** o navegador WebKit do Playwright não está instalado neste computador. Rodar `QA_BROWSER=webkit` depois de instalar.
- Jest (`services/__tests__/webPushNotices.test.ts` e o resto): 22 suítes, 221 testes aprovados.
- **Nada disso prova entrega real.** Não foi testado: push no iPhone e no Android com o app fechado, rede normal, produção, Xiaomi com bateria restrita.
