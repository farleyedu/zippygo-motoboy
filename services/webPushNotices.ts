/**
 * Avisos do service worker (public/offer-push-sw.js) do lado da página, só na Web.
 * - "zippygo:neutro": aviso sem dados mostrado quando um push não pode aparecer; some quando o app fica visível.
 * - "push-shown-in-focus": o service worker mostrou um aviso com o app em foco; a faixa do app já avisa, então ele é fechado.
 * - Avisos de chat ("chat:<conversa>") são fechados ao abrir as conversas.
 */
export const NEUTRAL_NOTICE_TAG = 'zippygo:neutro';
export type ChatPushNotice = { chatMessageId: string; channel: string; threadKey: string; recipientSessionId: string };

export function readChatPushNotice(data: unknown): ChatPushNotice | null {
  if (!data || typeof data !== 'object') return null;
  const value = data as Record<string, unknown>;
  return typeof value.chatMessageId === 'string' && !!value.chatMessageId && typeof value.threadKey === 'string' && !!value.threadKey
    && typeof value.channel === 'string' && !!value.channel && typeof value.recipientSessionId === 'string' && !!value.recipientSessionId
    ? { chatMessageId: value.chatMessageId, channel: value.channel, threadKey: value.threadKey, recipientSessionId: value.recipientSessionId }
    : null;
}

/** Abertura a frio: o service worker abre "/?chatNotice=<json>". Só vale depois que o app confirmar a mesma sessão. */
export function consumeChatNoticeParam(): ChatPushNotice | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href), raw = url.searchParams.get('chatNotice');
    if (!raw) return null;
    url.searchParams.delete('chatNotice');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    return readChatPushNotice(JSON.parse(raw));
  } catch { return null; }
}

/** Conversa para abrir em /conversas, no mesmo formato do toque no aviso nativo. */
export function chatNoticeRoute(notice: ChatPushNotice, motoboyId: number | string | null | undefined) {
  const parts = notice.threadKey.split(':'), target = parts[1] === String(motoboyId) ? parts[2] : parts[1];
  return { pathname: '/conversas' as const, params: { channel: notice.channel, messageId: notice.chatMessageId, ...(notice.channel === 'private' && target ? { target } : {}) } };
}

export async function closeWebNotices(match: (tag: string) => boolean): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    for (const notice of await registration?.getNotifications() || []) if (match(notice.tag)) notice.close();
  } catch { /* O painel do sistema não bloqueia o app. */ }
}

/** Liga a limpeza dos avisos na página. Devolve a função que desliga. */
export function watchWebPushNotices(): () => void {
  if (typeof document === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
  const visible = () => { if (document.visibilityState === 'visible') void closeWebNotices(tag => tag === NEUTRAL_NOTICE_TAG); };
  const message = (event: MessageEvent) => {
    const data = event.data as { type?: unknown; tag?: unknown } | null;
    if (data?.type === 'push-shown-in-focus' && typeof data.tag === 'string') { const tag = data.tag; void closeWebNotices(t => t === tag); }
  };
  visible();
  document.addEventListener('visibilitychange', visible);
  navigator.serviceWorker.addEventListener('message', message);
  return () => { document.removeEventListener('visibilitychange', visible); navigator.serviceWorker.removeEventListener('message', message); };
}
