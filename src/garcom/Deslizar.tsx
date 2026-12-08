// Cartão que desliza: → resolve, ← adia. O fundo diz o que vai acontecer; os botões do cartão fazem o mesmo sem gesto.
import React, { useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useSemCliqueAoArrastar } from './arrasto';
import { Txt } from './pecas';
import { useCores } from './tema';

const LIMITE = 92;
export type Lado = { rotulo: string; icone: LucideIcon; cor: string; fn: () => void };

export function Deslizar({ dir, esq, raio = 18, children }: { dir?: Lado; esq?: Lado; raio?: number; children: React.ReactNode }) {
  const { reduz } = useCores(), x = useRef(new Animated.Value(0)).current, [lado, setLado] = useState<'dir' | 'esq' | null>(null), [pronto, setPronto] = useState(false);
  const clique = useSemCliqueAoArrastar();
  const lados = useRef({ dir, esq }); lados.current = { dir, esq };
  const mover = useRef({ lado: null as 'dir' | 'esq' | null, pronto: false });
  const gesto = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => {
      clique.marcar();
      const l = g.dx > 0 ? 'dir' : 'esq', tem = !!lados.current[l], dx = tem ? g.dx : g.dx / 5, p = tem && Math.abs(dx) > LIMITE;
      x.setValue(dx);
      if (mover.current.lado !== l) { mover.current.lado = l; setLado(l); }
      if (mover.current.pronto !== p) { mover.current.pronto = p; setPronto(p); }
    },
    onPanResponderRelease: (_, g) => {
      clique.marcar();
      const l = g.dx > LIMITE ? lados.current.dir : g.dx < -LIMITE ? lados.current.esq : undefined;
      const fim = () => { mover.current = { lado: null, pronto: false }; setLado(null); setPronto(false); };
      if (!l) { Animated.timing(x, { toValue: 0, duration: reduz ? 0 : 240, useNativeDriver: Platform.OS !== 'web' }).start(fim); return; }
      Animated.timing(x, { toValue: g.dx > 0 ? 480 : -480, duration: reduz ? 0 : 200, useNativeDriver: Platform.OS !== 'web' }).start(() => { fim(); l.fn(); x.setValue(0); });
    },
    onPanResponderTerminate: () => { Animated.timing(x, { toValue: 0, duration: 160, useNativeDriver: Platform.OS !== 'web' }).start(() => setLado(null)); },
  })).current;
  const fundo = lado === 'dir' ? dir : lado === 'esq' ? esq : undefined;
  return <View ref={clique.ref} style={{ borderRadius: raio, overflow: 'hidden' }}>
    {fundo && <View style={[StyleSheet.absoluteFill, { borderRadius: raio, backgroundColor: fundo.cor, opacity: pronto ? 1 : .55, flexDirection: lado === 'dir' ? 'row' : 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 22 }]}>
      <fundo.icone size={20} color="#fff" /><Txt t={14} peso="x" cor="#fff">{fundo.rotulo}</Txt>
    </View>}
    <Animated.View {...gesto.panHandlers} style={[{ transform: [{ translateX: x }] }, Platform.OS === 'web' ? ({ touchAction: 'pan-y', userSelect: 'none' } as object) : null]}>{children}</Animated.View>
  </View>;
}
