import { describe, expect, it, jest } from '@jest/globals';
import { createWebKeepAwake, type WakeLockSentinelLike } from '../webKeepAwake';

function setup(opts: { supported?: boolean; fail?: boolean } = {}) {
  const handlers = new Map<string, () => void>();
  const doc = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (type: string, fn: () => void) => { handlers.set(type, fn); },
    removeEventListener: (type: string) => { handlers.delete(type); },
  };
  const locks: Array<WakeLockSentinelLike & { release: jest.Mock<() => Promise<void>>; onRelease?: () => void }> = [];
  const request = jest.fn(async (_: 'screen') => {
    if (opts.fail) throw new Error('negado');
    const lock = { released: false, onRelease: undefined as undefined | (() => void), release: jest.fn(async () => { lock.released = true; }), addEventListener: (_: 'release', fn: () => void) => { lock.onRelease = fn; } };
    locks.push(lock); return lock;
  });
  const log = jest.fn();
  const keeper = createWebKeepAwake({ wakeLock: opts.supported === false ? undefined : { request }, doc: doc as never, log });
  const flush = () => new Promise(r => setTimeout(r, 0));
  return { keeper, doc, handlers, locks, request, log, flush };
}

describe('tela acesa no web', () => {
  it('pede o bloqueio ao ficar online com a página visível', async () => {
    const t = setup(); t.keeper.setActive(true); await t.flush();
    expect(t.request).toHaveBeenCalledTimes(1);
    expect(t.request).toHaveBeenCalledWith('screen');
  });
  it('não pede com a página oculta e pede ao voltar a ficar visível', async () => {
    const t = setup(); t.doc.visibilityState = 'hidden';
    t.keeper.setActive(true); await t.flush();
    expect(t.request).not.toHaveBeenCalled();
    t.doc.visibilityState = 'visible'; t.handlers.get('visibilitychange')!(); await t.flush();
    expect(t.request).toHaveBeenCalledTimes(1);
  });
  it('pede de novo quando o navegador solta o bloqueio ao ocultar', async () => {
    const t = setup(); t.keeper.setActive(true); await t.flush();
    t.doc.visibilityState = 'hidden'; t.locks[0].released = true; t.locks[0].onRelease!(); // o navegador soltou sozinho
    t.handlers.get('visibilitychange')!(); await t.flush();
    expect(t.request).toHaveBeenCalledTimes(1);
    t.doc.visibilityState = 'visible'; t.handlers.get('visibilitychange')!(); await t.flush();
    expect(t.request).toHaveBeenCalledTimes(2);
  });
  it('solta ao encerrar o turno', async () => {
    const t = setup(); t.keeper.setActive(true); await t.flush();
    t.keeper.setActive(false); await t.flush();
    expect(t.locks[0].release).toHaveBeenCalledTimes(1);
    expect(t.handlers.has('visibilitychange')).toBe(false);
  });
  it('solta o bloqueio que chega depois de desligar', async () => {
    const t = setup(); t.keeper.setActive(true); t.keeper.setActive(false); await t.flush();
    expect(t.locks[0].release).toHaveBeenCalledTimes(1);
  });
  it('não quebra sem suporte nem quando o navegador nega', async () => {
    const a = setup({ supported: false }); a.keeper.setActive(true); await a.flush();
    expect(a.log).toHaveBeenCalled();
    const b = setup({ fail: true }); b.keeper.setActive(true); await b.flush();
    expect(b.log).toHaveBeenCalled();
    expect(() => b.keeper.setActive(false)).not.toThrow();
  });
});
