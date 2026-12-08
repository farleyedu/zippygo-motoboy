// Arrastar um item até a pessoa, a mesa toda ou outra mesa. Tocar na alça abre o menu do item (o mesmo sem gesto).
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, View } from 'react-native';
import { GripVertical } from 'lucide-react-native';
import { vibrar } from '../avisos';
import { Txt } from '../pecas';
import { useCores } from '../tema';
import { alvoEm, Caixa } from './regras';

type Valor = { registrar: (id: string, v: View | null) => void; comecar: (rotulo: string) => void; mover: (x: number, y: number) => void; soltar: (x: number, y: number) => string | null; parar: () => void; sobre: string | null; arrastando: boolean };
const Contexto = createContext<Valor | null>(null);

export function AreaDeArrasto({ children, onArrastando }: { children: React.ReactNode; onArrastando?: (sim: boolean) => void }) {
  const { c } = useCores(), raiz = useRef<View>(null), alvos = useRef(new Map<string, View>()), caixas = useRef<Caixa[]>([]), origem = useRef({ x: 0, y: 0 });
  const pos = useRef(new Animated.ValueXY()).current, [rotulo, setRotulo] = useState<string | null>(null), [sobre, setSobre] = useState<string | null>(null), sobreRef = useRef<string | null>(null);
  const marcar = (id: string | null) => { if (sobreRef.current !== id) { sobreRef.current = id; setSobre(id); if (id) vibrar(10); } };
  const parar = () => { setRotulo(null); marcar(null); onArrastando?.(false); };
  // Os alvos se abrem na tela quando o arrasto começa: mede depois que eles assentam.
  useEffect(() => {
    if (rotulo === null) return;
    const t = setTimeout(() => { caixas.current = []; alvos.current.forEach((el, id) => el.measureInWindow((x, y, w, h) => { caixas.current.push({ id, x, y, w, h }); })); }, 50);
    return () => clearTimeout(t);
  }, [rotulo]);
  const v: Valor = {
    registrar: (id, x) => { if (x) alvos.current.set(id, x); else alvos.current.delete(id); },
    comecar: r => {
      caixas.current = [];
      raiz.current?.measureInWindow((x, y) => { origem.current = { x, y }; });
      setRotulo(r); onArrastando?.(true); vibrar();
    },
    mover: (x, y) => { pos.setValue({ x: x - origem.current.x - 70, y: y - origem.current.y - 58 }); marcar(alvoEm(caixas.current, x, y)); },
    soltar: (x, y) => { const id = alvoEm(caixas.current, x, y); parar(); return id; }, parar, sobre, arrastando: rotulo !== null,
  };
  return <Contexto.Provider value={v}><View ref={raiz} collapsable={false} style={{ flex: 1 }}>
    {children}
    {rotulo !== null && <Animated.View pointerEvents="none" accessibilityElementsHidden style={{ position: 'absolute', left: 0, top: 0, width: 140, zIndex: 80, alignItems: 'center', transform: pos.getTranslateTransform() }}>
      <View style={{ maxWidth: 180, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: c.ac, boxShadow: '0 10px 24px rgba(0,0,0,.35)' }}><Txt t={13.5} peso="x" cor={c.onAc} numberOfLines={2}>{rotulo}</Txt></View>
    </Animated.View>}
  </View></Contexto.Provider>;
}
export const useArrasto = () => useContext(Contexto)!;

export function Alca({ rotulo, onSoltar, onTocar }: { rotulo: string; onSoltar: (alvo: string) => void; onTocar: () => void }) {
  const { c } = useCores(), a = useArrasto(), ref = useRef({ a, rotulo, onSoltar, onTocar }), indo = useRef(false);
  ref.current = { a, rotulo, onSoltar, onTocar };
  const gesto = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onStartShouldSetPanResponderCapture: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => { indo.current = false; },
    onPanResponderMove: (_, g) => {
      if (!indo.current && Math.hypot(g.dx, g.dy) > 8) { indo.current = true; ref.current.a.comecar(ref.current.rotulo); }
      if (indo.current) ref.current.a.mover(g.moveX, g.moveY);
    },
    onPanResponderRelease: (_, g) => {
      if (!indo.current) { ref.current.onTocar(); return; }
      indo.current = false;
      const id = ref.current.a.soltar(g.moveX, g.moveY);
      if (id) ref.current.onSoltar(id);
    },
    onPanResponderTerminate: () => { if (indo.current) ref.current.a.parar(); indo.current = false; },
  })).current;
  return <View {...gesto.panHandlers} accessible accessibilityRole="button" accessibilityLabel={`Mexer em ${rotulo}: arraste até uma pessoa ou toque`} onAccessibilityTap={onTocar}
    style={[{ width: 42, minHeight: 48, alignItems: 'center', justifyContent: 'center' }, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object) : null]}><GripVertical size={20} color={c.mu} /></View>;
}
