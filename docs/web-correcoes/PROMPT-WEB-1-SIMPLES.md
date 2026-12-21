# PROMPT 1 — Web (PWA): melhorias simples

**Motor recomendado: Sonnet.** São quatro mudanças pequenas e isoladas, sem mexer no servidor.

---

## Cole isto na conversa

Você vai fazer 4 melhorias no app web (PWA) do motoboy, no repositório `zippygo-motoboy`. Responda em português do Brasil, com frases curtas e simples. O dono do ZippyGo não é programador e às vezes ouve as respostas em voz alta.

### Antes de começar
1. Leia `AGENTS.md` e `docs/pwa-continuidade-do-turno.md` e `docs/WEB-IOS.md`.
2. Rode `git status`. Existem arquivos alterados que NÃO são seus: `app/(motoboy)/acerto.tsx`, `ganhos.tsx`, `historico.tsx`, `historicoRotas.tsx`, `reciboHistorico.tsx`, `rotaHistorico.tsx`, `src/delivery/offerDetails.ts`, `src/ui/OfferEarnings.tsx`, `docs/validacao-etapa5/push-native-results.json`. Não mexa neles, não descarte e não faça commit deles.
3. Fique na branch atual. Não faça commit, push, deploy nem build sem eu pedir.
4. Não altere o comportamento do app nativo (Android/iOS). Toda mudança deve valer só quando `Platform.OS === 'web'`.
5. Não mexa em `components/locationTask.ts`, `services/trackingService.ts` nem em nada de GPS em segundo plano.

### Melhoria 1 — Manter a tela acesa durante o turno (web)
Problema: no web o GPS só funciona com a página visível. Se a tela do celular apaga, o GPS para e a loja perde a posição.
- Use a Screen Wake Lock API do navegador (`navigator.wakeLock.request('screen')`). Não use o pacote `expo-keep-awake` no web sem conferir que ele funciona lá.
- Ative somente quando: é web, existe turno online e a página está visível.
- Quando a página fica oculta o navegador solta o bloqueio sozinho. Peça de novo quando ela voltar a ficar visível (evento `visibilitychange`).
- Solte ao encerrar o turno ou ficar offline.
- Se o navegador não suportar ou der erro, não mostre erro: siga normal e registre só no console.
- Crie um serviço pequeno (por exemplo `services/webKeepAwake.ts`) e um hook que o use. Evite lógica solta dentro de telas.
- Em Configurações, adicione uma opção "Manter a tela acesa durante o turno", ligada por padrão, só no web. Explique em uma frase que gasta mais bateria.
- Escreva testes na mesma linha dos existentes (`services/__tests__/`), com o `navigator.wakeLock` simulado: pede ao ficar online e visível, solta ao ocultar e ao encerrar, pede de novo ao voltar, não quebra sem suporte.

### Melhoria 2 — Vibração no web
Problema: o deslizar para confirmar entrega e o chat não vibram no web.
- Em `src/ui/CompletionKit.tsx` (função `buzz`) e `src/chat/VoiceComposer.tsx` (função `buzz`) o web retorna sem fazer nada.
- No web, use `navigator.vibrate?.(...)` com padrões curtos, respeitando a preferência de vibração do app. Sem suporte (iPhone), não faça nada e não dê erro.
- Veja como `src/garcom/avisos.ts` já faz isso e reaproveite a ideia. Se fizer sentido, crie uma função única compartilhada em vez de repetir.

### Melhoria 3 — Instalação no Android (web)
Problema: só existe uma dica em texto. Não há botão "Instalar" e o manifesto tem um único ícone de 1024.
- Em `app/+html.tsx` e `public/manifest.json`: adicione ícones de 192×192 e 512×512 (`purpose: any`) e uma versão `maskable`. Gere os arquivos a partir de `public/icon.png` e coloque em `public/`. Se não conseguir gerar imagens aqui, crie os arquivos com uma ferramenta disponível (por exemplo `sharp` via script temporário) e apague o script depois. Se nada funcionar, avise e deixe só a lista do que falta.
- Capture o evento `beforeinstallprompt` (guarde-o; ele só existe no Chrome/Android) e mostre um botão "Instalar o app" em `src/ui/OperationalStatus.tsx`, no lugar da dica atual, somente quando: é web, modo `web-browser` (não instalado) e o evento existe. Ao tocar, chame `prompt()`. Depois de instalar (`appinstalled`), esconda o botão.
- No iPhone o botão não existe: mantenha a orientação atual de Compartilhar → Adicionar à Tela de Início.
- Mantenha o visual dentro do padrão das telas existentes (`src/ui/Kit.tsx`, tema). Compare com `docs/prototipo-motoboy/` quando mexer em tela.

### Melhoria 4 — Aviso de versão nova (web)
Problema: quem deixa o app aberto continua na versão antiga depois de um deploy, e uma API nova pode quebrar o app velho.
- Na build web, gere um identificador de versão (pode ser o hash do commit ou data/hora da build) e publique em um arquivo pequeno, por exemplo `/version.json`. Ajuste o `vercel.json` ou o script de build se precisar, sem quebrar `npx expo export --platform web`.
- No app web, consulte `/version.json` (sem cache) ao voltar a ficar visível e a cada 10 minutos com a página visível. Se for diferente da versão carregada, mostre uma faixa discreta: "Tem uma versão nova. Toque para atualizar".
- Nunca recarregue a página sozinho: o motoboy pode estar no meio de uma entrega. Só recarregue quando ele tocar. Antes de recarregar, não pode haver conclusão de entrega em andamento (`phase` `sending`); se houver, espere.
- Teste a comparação de versões e o "não recarrega durante envio".

### Como terminar
1. Rode `npx tsc --noEmit` e as suítes `npx jest --watchAll=false` relevantes. Informe quais passaram. Existem falhas antigas nos arquivos `docs/validacao-etapa2/lote3/session-tests.cjs` e nos 3 testes "Tela: …" de consentimento; elas já existiam antes. Não tente consertá-las; só diga se apareceu algo NOVO.
2. Rode `npx expo export --platform web` para garantir que o build web passa.
3. Se tirar capturas de tela para conferir, apague-as depois.
4. Atualize `docs/WEB-IOS.md` com uma seção curta e datada dizendo o que mudou.
5. Ao final, diga em linguagem simples: o que ficou pronto, o que foi testado, o que NÃO foi possível testar (tudo que exige celular de verdade: tela apagando, vibração, botão de instalar no Android, atualização) e o que eu preciso fazer agora.
