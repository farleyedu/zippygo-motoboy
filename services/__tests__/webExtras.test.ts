import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { canReloadNow, fetchRemoteBuildId, isNewVersion } from '../webVersion';
import { vibrateWeb } from '../webVibrate';
import { hasInstallPrompt, initWebInstallPrompt, promptInstall, resetInstallPromptForTests } from '../webInstallPrompt';

describe('versão nova', () => {
  it('compara a versão carregada com a publicada', () => {
    expect(isNewVersion('abc', 'def')).toBe(true);
    expect(isNewVersion('abc', 'abc')).toBe(false);
    expect(isNewVersion('', 'def')).toBe(false);
    expect(isNewVersion('dev', 'def')).toBe(false);
    expect(isNewVersion('abc', null)).toBe(false);
  });
  it('não recarrega durante o envio da conclusão', () => {
    expect(canReloadNow('sending')).toBe(false);
    for (const p of [undefined, 'draft', 'pending', 'completed']) expect(canReloadNow(p)).toBe(true);
  });
  it('lê /version.json sem cache e tolera falhas', async () => {
    const ok = jest.fn(async (_url: unknown, _init?: unknown) => ({ ok: true, json: async () => ({ version: 'v2' }) })) as unknown as typeof fetch;
    expect(await fetchRemoteBuildId(ok)).toBe('v2');
    expect((ok as unknown as jest.Mock).mock.calls[0][1]).toMatchObject({ cache: 'no-store' });
    expect(await fetchRemoteBuildId((async () => { throw new Error('rede'); }) as unknown as typeof fetch)).toBeNull();
    expect(await fetchRemoteBuildId((async () => ({ ok: false })) as unknown as typeof fetch)).toBeNull();
  });
});

describe('vibração no web', () => {
  it('usa navigator.vibrate quando existe e ignora quando não existe', () => {
    const vibrate = jest.fn(() => true);
    expect(vibrateWeb([10, 20], { vibrate })).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([10, 20]);
    expect(vibrateWeb(10, {})).toBe(false);
    expect(vibrateWeb(10, { vibrate: () => { throw new Error('x'); } })).toBe(false);
  });
});

describe('instalar o app', () => {
  beforeEach(() => resetInstallPromptForTests());
  it('guarda o evento, chama prompt() uma vez e esconde depois de instalar', async () => {
    const handlers = new Map<string, (e: Event) => void>();
    initWebInstallPrompt({ addEventListener: (t: string, fn: (e: Event) => void) => { handlers.set(t, fn); } } as never);
    expect(hasInstallPrompt()).toBe(false);
    const prompt = jest.fn(async () => {});
    const event = { preventDefault: jest.fn(), prompt } as unknown as Event;
    handlers.get('beforeinstallprompt')!(event);
    expect(hasInstallPrompt()).toBe(true);
    expect(await promptInstall()).toBe(true);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(hasInstallPrompt()).toBe(false);
    handlers.get('beforeinstallprompt')!(event);
    handlers.get('appinstalled')!(new Event('appinstalled'));
    expect(hasInstallPrompt()).toBe(false);
  });
});
