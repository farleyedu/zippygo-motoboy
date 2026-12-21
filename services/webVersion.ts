/** Aviso de versão nova no web. O id da versão entra no bundle (EXPO_PUBLIC_BUILD_ID) e em /version.json. */
export const LOADED_BUILD_ID: string = process.env.EXPO_PUBLIC_BUILD_ID ?? '';
export const VERSION_CHECK_INTERVAL_MS = 10 * 60 * 1000;

/** Sem id embutido (build local) ou sem id remoto válido, nunca há "versão nova". */
export function isNewVersion(loaded: string | undefined, remote: string | undefined | null): boolean {
  return !!loaded && !!remote && loaded !== 'dev' && loaded !== remote;
}

/** Recarregar só é seguro se nenhuma conclusão de entrega estiver sendo enviada. */
export function canReloadNow(completionPhase: string | undefined): boolean {
  return completionPhase !== 'sending';
}

export async function fetchRemoteBuildId(fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const response = await fetcher(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return null;
    const data = await response.json() as { version?: unknown };
    return typeof data.version === 'string' && data.version ? data.version : null;
  } catch { return null; }
}
