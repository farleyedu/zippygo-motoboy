import { useEffect } from 'react';
import { Platform } from 'react-native';
import { createBrowserKeepAwake } from '../../services/webKeepAwake';

/** Só no web: mantém a tela acesa enquanto `active` for verdadeiro (turno online e opção ligada). */
export function useWebKeepAwake(active: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !active) return;
    const keeper = createBrowserKeepAwake();
    keeper.setActive(true);
    return () => keeper.dispose();
  }, [active]);
}
