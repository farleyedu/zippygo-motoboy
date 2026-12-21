# PROMPT 2 — Web (PWA): avisos (push) com o app fechado

**Motor recomendado: Opus.** Mexe no service worker, no contrato com o servidor (`motoboyBackEnd`) e em regras de segurança de sessão. Um erro aqui faz o motoboy perder oferta ou receber aviso de outra pessoa.

Se quiser economizar, faça só a Parte A com Opus e a Parte B com Sonnet depois que o desenho estiver pronto. A Parte A é a que exige raciocínio.

---

## Cole isto na conversa

Você vai melhorar os avisos (Web Push) do app web (PWA) do motoboy. Responda em português do Brasil, frases curtas e simples. O dono do ZippyGo não é programador e às vezes ouve as respostas em voz alta.

### Antes de começar
1. Leia `AGENTS.md`, `docs/pwa-continuidade-do-turno.md`, `docs/WEB-IOS.md` e `docs/OFERTAS-PRIORITARIAS.md`.
2. Leia o código que existe hoje: `public/offer-push-sw.js`, `services/webOfferPush.ts`, `services/webPushGuidance.ts`, `src/chat/push.ts`, `src/chat/ChatNotices.tsx`, `src/delivery/offerAttention.ts`, `src/delivery/useOfferNoticeCleanup.ts`. No servidor: `C:\Users\farley.silva\MotoboyApp\motoboyBackEnd` (procure o endpoint `PUT /api/v2/motoboys/me/session/offer/web-push` e o envio `aes128gcm`) e `docs/DISPONIBILIDADE-E-OFERTAS.md` de lá.
3. Rode `git status` nos dois repositórios. Existem alterações que NÃO são suas (no app: `app/(motoboy)/acerto.tsx`, `ganhos.tsx`, `historico.tsx`, `historicoRotas.tsx`, `reciboHistorico.tsx`, `rotaHistorico.tsx`, `src/delivery/offerDetails.ts`, `src/ui/OfferEarnings.tsx`; no servidor, a Parte A da tela de Gestão, ainda sem commit). Não mexa, não descarte, não inclua em commit.
4. Não faça commit, push, deploy, migration em banco real nem build sem eu pedir. Não altere o comportamento do app nativo.
5. Nunca coloque chaves VAPID, tokens ou segredos em arquivo versionado, chat ou log.
6. Comece apresentando um plano curto e a lista de arquivos nos dois repositórios, e espere meu OK antes de editar o servidor.

### Parte A — Todo push precisa mostrar uma notificação (o mais importante)

Problema encontrado: em `public/offer-push-sw.js`, vários caminhos terminam com `return` sem chamar `showNotification`: dados ilegíveis, oferta vencida, oferta de outra sessão, aviso do garçom quando a janela está em foco. Navegadores exigem que todo push (com `userVisibleOnly: true`) mostre algo:
- O Chrome mostra uma notificação genérica ("o site foi atualizado em segundo plano").
- O Safari (iPhone) pode cancelar a inscrição depois de alguns pushes sem notificação visível. Isso é uma suspeita a confirmar na documentação oficial da Apple antes de agir; não afirme sem verificar.

O que fazer:
1. Liste todos os caminhos do service worker que não mostram notificação e, para cada um, diga se é seguro mostrar algo e o quê. Regras que NÃO podem quebrar:
   - Aviso de outra sessão ou de outra pessoa não pode aparecer com o conteúdo real. Se for preciso mostrar algo para cumprir a regra do navegador, use um texto neutro e que se feche sozinho (por exemplo, fechar a notificação logo em seguida), sem dados da oferta.
   - Oferta vencida não pode aparecer como se estivesse valendo.
   - Com o app em primeiro plano e em foco, a faixa do próprio app já avisa. Ver se dá para decidir isso sem violar a regra do navegador.
2. Proponha o desenho (mostrar e fechar logo, aviso neutro, ou outra opção) com prós e contras. Espere meu OK.
3. Implemente no service worker e em `webOfferPush.ts`. Mantenha: nenhum cache de API/token no service worker, validação de `recipientSessionId`, expiração e o isolamento por sessão que já existem.
4. Atualize os testes existentes em `docs/validacao-web-ios/` e `docs/validacao-etapa5/` e crie novos para cada caminho que antes não mostrava nada. Eles devem provar que nenhum dado da oferta vaza para a pessoa errada.
5. Teste em Chromium e WebKit pelos roteiros Playwright que já existem (`QA_BROWSER=webkit`). Deixe claro no relatório que isso NÃO prova o comportamento no iPhone real.

### Parte B — Aviso de mensagens do chat com o app fechado

Hoje o push web cobre só ofertas. Mensagens da loja só avisam com o app aberto (`ChatNotices`).
1. No servidor: descubra como o chat nativo envia push (Expo/FCM) e como as inscrições web são guardadas. Proponha o menor desenho para enviar também o push de chat para inscrições web, reaproveitando a inscrição e a chave VAPID que já existem. Não crie segundo service worker.
2. Contrato do aviso de chat (defina e documente em `docs/` do app e do servidor): tipo (`modo: 'chat'`), id da conversa, id do estabelecimento, se é menção, e nada do texto da mensagem se isso for dado sensível (decida e justifique). Respeite as preferências de som e vibração do motoboy.
3. No service worker: mostre a notificação do chat; ao tocar, abra `/conversas` (ou rota equivalente) na conversa certa, só depois de a sessão confirmar que o motoboy tem acesso. Não mostre aviso de chat de outra sessão. Não repita aviso de mensagem já lida. Com o app em foco, não duplique a faixa do app.
4. Respeite o limite de notificações: agrupe por conversa (`tag`) para não encher a tela.
5. Atualize o texto de orientação em `services/webPushGuidance.ts`: hoje ele fala só de "novos pedidos". Ajuste sem prometer entrega garantida com o app fechado (a entrega depende do navegador e do sistema).
6. Testes no servidor (unitários e, se existir PostgreSQL de teste, de integração) e no app (service worker simulado + Playwright). Informe o que passou e o que não rodou.

### Parte C — Som da oferta nova com o app aberto no web (se sobrar tempo; pode ficar para depois)
Não encontrei som próprio para oferta nova quando o app web está aberto (o chat tem). Verifique se isso é verdade; se for, avalie tocar o som já existente respeitando a preferência de som. Cuidado: navegadores bloqueiam áudio antes de o usuário tocar na página. Se não der para garantir, só documente a limitação e não implemente.

### Como terminar
1. `npx tsc --noEmit`, `npx jest --watchAll=false` e os roteiros Node/Playwright que você alterou. Existem falhas antigas em `docs/validacao-etapa2/lote3/session-tests.cjs` e nos 3 testes "Tela: …" de consentimento, que já existiam; diga só se aparecer algo NOVO. No servidor, rode os testes relacionados e informe.
2. `npx expo export --platform web` precisa passar.
3. Apague capturas de tela temporárias.
4. Atualize `docs/WEB-IOS.md` e o documento do servidor com seções curtas e datadas.
5. Ao final, em linguagem simples: o que ficou pronto, o que foi testado, o que NÃO foi possível testar (push real no iPhone e no Android com o app fechado, em rede normal, em produção; Xiaomi com bateria restrita), o que depende de publicar o servidor antes do app, e o que eu preciso fazer agora. Diga em que ordem publicar: servidor primeiro, depois o web.
