import { Platform } from 'react-native';
import { useOperationalSession } from '../contexts/OperationalSessionContext';
import { useAppForeground } from '../hooks/useAppForeground';
import { useWebKeepAwake } from '../hooks/useWebKeepAwake';
import { useZippyTheme } from './theme';

/** Sem visual: mantém a tela acesa no web com turno online, página visível e opção ligada. */
export function KeepAwake() {
  const turn = useOperationalSession(), { keepAwake } = useZippyTheme(), visible = useAppForeground();
  const online = !!turn.session && ['online', 'reconnecting'].includes(turn.phase);
  useWebKeepAwake(Platform.OS === 'web' && keepAwake && online && visible);
  return null;
}
