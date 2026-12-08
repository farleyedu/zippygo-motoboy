// A mesa aberta (P13).
import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { TelaMesa } from '../../../src/garcom/mesa/TelaMesa';

export default function Mesa() {
  const { id } = useLocalSearchParams<{ id: string }>(), focada = useIsFocused();
  return <TelaMesa key={id} mesaId={id} focada={focada} />;
}
