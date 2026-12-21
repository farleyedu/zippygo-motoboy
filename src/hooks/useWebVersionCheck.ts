import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { canReloadNow, fetchRemoteBuildId, isNewVersion, LOADED_BUILD_ID, VERSION_CHECK_INTERVAL_MS } from '../../services/webVersion';

/** Só no web. Nunca recarrega sozinho: `apply` é chamado pelo toque do motoboy e espera um envio em andamento. */
export function useWebVersionCheck(completionPhase: string | undefined) {
  const [available, setAvailable] = useState(false), [waiting, setWaiting] = useState(false);
  const phase = useRef(completionPhase); phase.current = completionPhase;
  const web = Platform.OS === 'web' && !!LOADED_BUILD_ID;

  useEffect(() => {
    if (!web) return;
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const remote = await fetchRemoteBuildId();
      if (alive && isNewVersion(LOADED_BUILD_ID, remote)) setAvailable(true);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => void check(), VERSION_CHECK_INTERVAL_MS);
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible); clearInterval(timer); };
  }, [web]);

  const apply = useCallback(() => {
    if (canReloadNow(phase.current)) window.location.reload(); else setWaiting(true);
  }, []);
  useEffect(() => { if (waiting && canReloadNow(completionPhase)) window.location.reload(); }, [waiting, completionPhase]);

  return { available: web && available, waiting, apply };
}
