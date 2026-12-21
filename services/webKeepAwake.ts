/**
 * Mantém a tela acesa no web (Screen Wake Lock API) enquanto há turno online.
 * O navegador solta o bloqueio sozinho quando a página fica oculta; pedimos de novo ao voltar.
 * Qualquer falha ou falta de suporte é silenciosa: o turno segue normal.
 */
export type WakeLockSentinelLike = { released?: boolean; release: () => Promise<void>; addEventListener?: (type: 'release', listener: () => void) => void };
export type KeepAwakeEnv = {
  wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>;
  log?: (message: string, error?: unknown) => void;
};

export type WebKeepAwake = { setActive: (active: boolean) => void; dispose: () => void };

export function createWebKeepAwake(env: KeepAwakeEnv): WebKeepAwake {
  const log = env.log ?? ((message, error) => console.log(`[keep-awake] ${message}`, error ?? ''));
  let wanted = false, sentinel: WakeLockSentinelLike | null = null, requesting = false, generation = 0;
  const visible = () => !env.doc || env.doc.visibilityState === 'visible';

  async function acquire() {
    if (!wanted || !visible() || sentinel || requesting) return;
    if (!env.wakeLock) { log('Wake Lock indisponível neste navegador.'); return; }
    requesting = true;
    const mine = generation;
    try {
      const lock = await env.wakeLock.request('screen');
      if (!wanted || mine !== generation) { await lock.release().catch(() => {}); return; }
      sentinel = lock;
      lock.addEventListener?.('release', () => { if (sentinel === lock) sentinel = null; });
    } catch (error) { log('Não foi possível manter a tela acesa.', error); }
    finally { requesting = false; }
  }
  async function release() {
    const lock = sentinel; sentinel = null;
    if (lock && !lock.released) await lock.release().catch(error => log('Falha ao soltar a tela.', error));
  }
  const onVisibility = () => { if (visible()) void acquire(); };

  return {
    setActive(active) {
      if (active === wanted) { if (active) void acquire(); return; }
      wanted = active; generation += 1;
      if (active) { env.doc?.addEventListener('visibilitychange', onVisibility); void acquire(); }
      else { env.doc?.removeEventListener('visibilitychange', onVisibility); void release(); }
    },
    dispose() { this.setActive(false); },
  };
}

export function createBrowserKeepAwake(): WebKeepAwake {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return createWebKeepAwake({});
  const nav = navigator as Navigator & { wakeLock?: KeepAwakeEnv['wakeLock'] };
  return createWebKeepAwake({ wakeLock: nav.wakeLock, doc: document });
}
