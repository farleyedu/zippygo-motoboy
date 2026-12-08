// ＋ Lançar pedido (P13). Cada vez que abre começa na mesa pedida; o que já foi anotado e não mandado continua lá.
import React, { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { TelaLancar } from '../../src/garcom/lancar/TelaLancar';

export default function Lancar() {
  const p = useLocalSearchParams<{ mesa?: string; rodada?: string; pessoa?: string }>(), focada = useIsFocused(), [vez, setVez] = useState(0), antes = useRef(focada);
  useEffect(() => { if (focada && !antes.current) setVez(v => v + 1); antes.current = focada; }, [focada]);
  return <TelaLancar key={`${vez}|${p.mesa ?? ''}|${p.rodada ?? ''}|${p.pessoa ?? ''}`} mesaInicial={p.mesa || null} rodada={p.rodada === '1'} pessoa={p.pessoa || null} focada={focada} />;
}
