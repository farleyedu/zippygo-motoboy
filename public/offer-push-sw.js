/* Apenas push; não intercepta fetch nem coloca API/token em cache. */
const contextCache = 'zippygo-push-context-v1';
const contextUrl = new URL('/__push_session__', self.location.origin).href;
// Garçom: quem está usando este aparelho (null = ninguém; aviso atrasado de quem saiu não aparece).
const garcomUrl = new URL('/__push_garcom__', self.location.origin).href;
// Todo push precisa mostrar uma notificação (userVisibleOnly). Quando o aviso não pode aparecer
// (ilegível, vencido, de outra sessão ou de outra pessoa), mostra este aviso neutro: sem dados, sem som,
// sempre com a mesma tag (no máximo um na tela). O app o fecha ao ficar visível.
const NEUTRAL_TAG = 'zippygo:neutro';
let contextWrite = Promise.resolve();
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data?.type === 'garcom-session') {
    event.waitUntil(caches.open(contextCache).then(cache => cache.put(garcomUrl, new Response(JSON.stringify({ pessoaId: event.data.pessoaId || null })))));
    return;
  }
  if (event.data?.type !== 'operational-session') return;
  contextWrite = contextWrite.catch(() => {}).then(() => caches.open(contextCache).then(cache => cache.put(contextUrl, new Response(JSON.stringify({ sessionId: event.data.sessionId || null })))));
  event.waitUntil(contextWrite);
});
function neutralNotice() {
  return self.registration.showNotification('ZippyGo', {
    body: 'Abra o app para ver as novidades.', icon: '/icon.png', tag: NEUTRAL_TAG,
    renotify: false, silent: true, data: { modo: 'neutro' },
  });
}
async function focusedWindows() {
  return (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(j => j.focused);
}
// Com o app em foco a faixa dele já avisa: mostra o aviso sem som/vibração (regra do navegador)
// e pede ao app que o feche.
async function showForFocus(focused, tag) {
  focused.forEach(j => j.postMessage({ type: 'push-shown-in-focus', tag }));
}
async function operationalContext() {
  await contextWrite;
  const stored = await (await caches.open(contextCache)).match(contextUrl);
  return stored ? await stored.json() : null;
}
async function avisoDoGarcom(aviso) {
  const guardado = await (await caches.open(contextCache)).match(garcomUrl), quem = guardado ? await guardado.json() : null;
  if (quem && quem.pessoaId !== aviso.data?.pessoaId) return neutralNotice();
  const focused = await focusedWindows();
  const vibra = !focused.length && Array.isArray(aviso.vibrate) && aviso.vibrate.length > 0;
  const tag = 'garcom:' + aviso.data?.tipo + ':' + aviso.data?.id;
  await self.registration.showNotification(String(aviso.title || 'Mesas'), {
    body: String(aviso.body || ''), icon: '/icon.png', tag, renotify: !focused.length,
    ...(focused.length ? { silent: true } : {}), ...(vibra ? { vibrate: aviso.vibrate } : {}), data: { ...aviso.data, modo: 'garcom' },
  });
  if (focused.length) await showForFocus(focused, tag);
}
function readChat(data) {
  return typeof data?.chatMessageId === 'string' && !!data.chatMessageId && typeof data.threadKey === 'string' && !!data.threadKey
    && typeof data.channel === 'string' && typeof data.recipientSessionId === 'string' && !!data.recipientSessionId ? data : null;
}
async function avisoDoChat(data) {
  const chat = readChat(data);
  if (!chat) return neutralNotice();
  const context = await operationalContext();
  if (context && context.sessionId !== chat.recipientSessionId) return neutralNotice();
  // sound/vibration já chegam do servidor com as preferências e o "silenciar" aplicados.
  const focused = await focusedWindows(), audible = !focused.length;
  const tag = 'chat:' + chat.threadKey;
  await self.registration.showNotification(chat.mentioned ? 'Você foi mencionado' : 'Nova mensagem da equipe', {
    body: chat.mentioned ? 'Uma mensagem precisa da sua atenção. Toque para abrir.' : 'Toque para abrir a conversa.',
    icon: '/icon.png', tag, renotify: audible && chat.mentioned === true,
    silent: !audible || chat.sound !== true, ...(audible && chat.vibration === true ? { vibrate: chat.mentioned ? [130, 90, 130, 90, 220] : [80] } : {}),
    data: { modo: 'chat', chatMessageId: chat.chatMessageId, channel: chat.channel, threadKey: chat.threadKey, recipientSessionId: chat.recipientSessionId },
  });
  if (focused.length) await showForFocus(focused, tag);
}
self.addEventListener('push', event => event.waitUntil((async () => {
  let data;
  try { data = event.data?.json(); } catch { return neutralNotice(); }
  if (data?.modo === 'garcom') return avisoDoGarcom(data);
  if (data?.modo === 'chat') return avisoDoChat(data);
  // Oferta vencida, incompleta ou de outra sessão nunca aparece como pedido valendo.
  if (!data?.offerId || !data.recipientSessionId || !Number.isFinite(Date.parse(data.expiresAtUtc)) || Date.parse(data.expiresAtUtc) <= Date.now()) return neutralNotice();
  const context = await operationalContext();
  if (context && context.sessionId !== data.recipientSessionId) return neutralNotice();
  await self.registration.showNotification('Tem pedido novo pra você', {
    body: 'Confira a rota e escolha quais pedidos aceitar.', icon: '/icon.png',
    tag: 'offer:' + data.offerId, renotify: false, requireInteraction: true,
    silent: data.sound === false, ...(data.vibration ? { vibrate: [120, 80, 120] } : {}),
    data: { offerId: data.offerId, recipientSessionId: data.recipientSessionId, expiresAtUtc: data.expiresAtUtc },
  });
})()));
async function openApp(message, coldUrl) {
  const aberta = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(j => new URL(j.url).origin === self.location.origin);
  if (aberta) { await aberta.focus(); if (message) aberta.postMessage(message); } else await self.clients.openWindow(coldUrl);
}
self.addEventListener('notificationclick', event => {
  const data = event.notification.data; event.notification.close();
  if (data?.modo === 'garcom') { event.waitUntil(openApp({ type: 'garcom-notification', data }, '/agora')); return; }
  if (data?.modo === 'neutro') { event.waitUntil(openApp(null, '/')); return; }
  if (data?.modo === 'chat') {
    event.waitUntil((async () => {
      const chat = readChat(data);
      if (!chat) return;
      const context = await operationalContext();
      if (context && context.sessionId !== chat.recipientSessionId) return;
      // A conversa só abre depois que o app confirmar a mesma sessão (ChatNotices).
      const notice = { chatMessageId: chat.chatMessageId, channel: chat.channel, threadKey: chat.threadKey, recipientSessionId: chat.recipientSessionId };
      await openApp({ type: 'chat-notification', ...notice }, '/?chatNotice=' + encodeURIComponent(JSON.stringify(notice)));
    })());
    return;
  }
  event.waitUntil((async () => {
    if (!data || Date.parse(data.expiresAtUtc) <= Date.now()) return;
    const context = await operationalContext();
    if (context && context.sessionId !== data.recipientSessionId) return;
    await openApp({ type: 'offer-notification', ...data }, '/?offerNotice=' + encodeURIComponent(data.offerId));
  })());
});
