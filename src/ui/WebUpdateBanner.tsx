import React from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { useDeliveryCompletion } from '../contexts/DeliveryCompletionContext';
import { useWebVersionCheck } from '../hooks/useWebVersionCheck';
import { useZippyTheme } from './theme';
import { type } from './Kit';

/** Faixa discreta no web quando há versão nova. A página só recarrega quando a pessoa toca. */
export function WebUpdateBanner() {
  const { colors } = useZippyTheme(), completion = useDeliveryCompletion();
  const { available, waiting, apply } = useWebVersionCheck(completion.draft?.phase);
  if (Platform.OS !== 'web' || !available) return null;
  return <Pressable accessibilityRole="button" accessibilityLiveRegion="polite" onPress={apply} disabled={waiting}
    style={{ backgroundColor: colors.accentSoft, paddingVertical: 8, paddingHorizontal: 14, alignItems: 'center' }}>
    <Text style={[type.small, { color: colors.ink, textAlign: 'center' }]}>{waiting ? 'Vamos atualizar assim que o envio terminar.' : 'Tem uma versão nova. Toque para atualizar'}</Text>
  </Pressable>;
}
