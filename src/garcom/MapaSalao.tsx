// Mapa do salão só para ver: planta publicada, cor do estado, número grande e UM ícone por mesa. Arrastar, pinça e botões de zoom.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { Bell, BrushCleaning, CalendarClock, Clock, CreditCard, HandPlatter, LucideIcon, Maximize, Smartphone, ZoomIn, ZoomOut } from 'lucide-react-native';
import { useSemCliqueAoArrastar } from './arrasto';
import { dur } from './regras';
import { Txt } from './pecas';
import { Cores, COR, COR_STATUS, NOME_STATUS, useCores } from './tema';
import type { DesenhoMesa, ElementoPlanta, MesaPlanta, MesaSalao, Piso, Ponto2 } from './tipos';

const ICONE: Record<string, [LucideIcon, string]> = {
  chamado: [Bell, COR.bad], pedido_pronto: [HandPlatter, COR.ok], conta_pedida: [CreditCard, COR.warn], aprovacao_pendente: [Smartphone, COR.ac],
  atraso_cozinha: [Clock, COR.bad], sem_pedido: [Clock, COR.warn], reserva_chegando: [CalendarClock, '#8b5cf6'], limpeza: [BrushCleaning, '#b07a3c'],
};
export const iconeDaMesa = (m: MesaSalao) => {
  const k = m.alertas.find(a => ICONE[a]) ?? (m.status === 'aguardando_limpeza' ? 'limpeza' : undefined);
  return k ? ICONE[k] : null;
};

const pts = (l: Ponto2[] | undefined) => (l ?? []).map(p => p.join(',')).join(' ');

function cadeiras(d: DesenhoMesa): [number, number][] {
  const redonda = d.forma === 'redonda' || d.forma === 'oval';
  return (d.cadeiras ?? []).map((c): [number, number] => {
    if (redonda && c.ang != null) { const a = c.ang * Math.PI / 180; return [Math.cos(a) * (d.w / 2 + 14), Math.sin(a) * (d.h / 2 + 14)]; }
    const p = c.pos ?? 0;
    return c.lado === 'n' ? [p * d.w, -d.h / 2 - 14] : c.lado === 's' ? [p * d.w, d.h / 2 + 14] : c.lado === 'o' ? [-d.w / 2 - 14, p * d.h] : [d.w / 2 + 14, p * d.h];
  });
}

function Elemento({ e, c }: { e: ElementoPlanta; c: Cores }) {
  if (['parede', 'mureta', 'divisoria'].includes(e.tipo)) return <Polyline points={pts(e.pontos)} fill="none" stroke={e.tipo === 'parede' ? c.parede : c.mesaBorda} strokeWidth={e.esp ?? (e.tipo === 'parede' ? 14 : 8)} strokeLinejoin="round" />;
  if (e.tipo === 'area' || e.tipo === 'corredor') return <Polygon points={pts(e.pontos)} fill={e.cor ?? c.mesaBorda} fillOpacity={.18} />;
  if (e.tipo === 'balcao' && e.pontos?.length) return <Polygon points={pts(e.pontos)} fill={c.balcao} />;
  if (e.x == null || e.y == null) return null;
  const t = `translate(${e.x} ${e.y}) rotate(${e.rot ?? 0})`;
  if (e.tipo === 'porta') return <G transform={t}><Line x1={-(e.larg ?? 90) / 2} y1={0} x2={(e.larg ?? 90) / 2} y2={0} stroke={c.piso} strokeWidth={16} /><Line x1={-(e.larg ?? 90) / 2} y1={0} x2={(e.larg ?? 90) / 2} y2={0} stroke={e.principal ? COR.ac : c.mesaBorda} strokeWidth={5} /></G>;
  if (e.tipo === 'janela') return <G transform={t}><Line x1={-(e.larg ?? 100) / 2} y1={0} x2={(e.larg ?? 100) / 2} y2={0} stroke="#7cc4e8" strokeWidth={8} /></G>;
  if (e.tipo === 'rotulo') return <SvgText x={e.x} y={e.y} fontSize={e.tam ?? 26} fill={c.plTexto} textAnchor="middle" opacity={.7}>{e.texto ?? ''}</SvgText>;
  if (!e.w || !e.h) return e.tipo === 'peca' ? <G transform={t}><Circle r={18} fill={c.mesaBorda} fillOpacity={.6} /></G> : null;
  const escada = e.tipo === 'escada';
  return <G transform={t}><Rect x={-e.w / 2} y={-e.h / 2} width={e.w} height={e.h} rx={6} fill={e.tipo === 'balcao' ? c.balcao : c.mesaBorda} fillOpacity={e.tipo === 'balcao' ? 1 : .5} />
    {escada && Array.from({ length: 7 }, (_, i) => <Line key={i} x1={-e.w! / 2} x2={e.w! / 2} y1={-e.h! / 2 + (i + 1) * e.h! / 8} y2={-e.h! / 2 + (i + 1) * e.h! / 8} stroke={c.plTexto} strokeOpacity={.4} strokeWidth={3} />)}</G>;
}

export function MapaSalao({ piso, desenhos, mesas, acesa, foco, onMesa, onSegurar }: {
  piso: Piso; desenhos: MesaPlanta[]; mesas: MesaSalao[]; acesa: (m: MesaSalao) => boolean; foco: string | null; onMesa: (m: MesaSalao) => void; onSegurar: (m: MesaSalao) => void;
}) {
  const { c } = useCores(), [caixa, setCaixa] = useState({ w: 0, h: 0 }), [zoom, setZoom] = useState(1);
  const pan = useRef(new Animated.ValueXY()).current, esc = useRef(new Animated.Value(1)).current, agora = useRef({ x: 0, y: 0, z: 1 });
  const limites = useMemo(() => {
    const xs = piso.contorno?.length ? piso.contorno.map(p => p[0]) : [0, piso.largura], ys = piso.contorno?.length ? piso.contorno.map(p => p[1]) : [0, piso.altura];
    const x = Math.min(...xs) - 40, y = Math.min(...ys) - 40;
    return { x, y, w: Math.max(...xs) + 40 - x, h: Math.max(...ys) + 40 - y };
  }, [piso]);
  const base = caixa.w && caixa.h ? Math.min(caixa.w / limites.w, caixa.h / limites.h) : 0, w = limites.w * base, h = limites.h * base;

  const aplicar = (x: number, y: number, z: number, anima = false) => {
    const zz = Math.min(5, Math.max(1, z)), mx = Math.max(0, (w * zz - caixa.w) / 2) + 60, my = Math.max(0, (h * zz - caixa.h) / 2) + 60;
    const n = { x: zz === 1 && z <= 1 ? 0 : Math.min(mx, Math.max(-mx, x)), y: zz === 1 && z <= 1 ? 0 : Math.min(my, Math.max(-my, y)), z: zz };
    agora.current = n; setZoom(n.z);
    if (anima) Animated.parallel([Animated.timing(pan, { toValue: { x: n.x, y: n.y }, duration: 200, useNativeDriver: false }), Animated.timing(esc, { toValue: n.z, duration: 200, useNativeDriver: false })]).start();
    else { pan.setValue({ x: n.x, y: n.y }); esc.setValue(n.z); }
  };
  const clique = useSemCliqueAoArrastar();
  const aplicarRef = useRef(aplicar); aplicarRef.current = aplicar;
  const gesto = useRef((() => {
    let ini = { x: 0, y: 0, z: 1 }, dist = 0;
    const dois = (t: { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
    return PanResponder.create({
      onMoveShouldSetPanResponder: (e, g) => e.nativeEvent.touches.length >= 2 || Math.hypot(g.dx, g.dy) > 8,
      onMoveShouldSetPanResponderCapture: (e, g) => e.nativeEvent.touches.length >= 2 || Math.hypot(g.dx, g.dy) > 14,
      onPanResponderGrant: e => { ini = { ...agora.current }; dist = e.nativeEvent.touches.length >= 2 ? dois(e.nativeEvent.touches as never) : 0; },
      onPanResponderMove: (e, g) => {
        clique.marcar();
        const t = e.nativeEvent.touches;
        if (t.length >= 2) { const d = dois(t as never); if (!dist) { dist = d; ini = { ...agora.current }; } aplicarRef.current(ini.x + g.dx, ini.y + g.dy, ini.z * d / dist); }
        else if (!dist) aplicarRef.current(ini.x + g.dx, ini.y + g.dy, ini.z);
      },
      onPanResponderRelease: () => { clique.marcar(); dist = 0; },
    });
  })()).current;

  useEffect(() => { aplicarRef.current(0, 0, 1); }, [piso.id, caixa.w, caixa.h]);
  useEffect(() => {
    const d = foco ? desenhos.find(m => m.mesaId === foco)?.desenho : null;
    if (!d || !base) return;
    const z = 2.2;
    aplicarRef.current((limites.w / 2 - (d.x - limites.x)) * base * z, (limites.h / 2 - (d.y - limites.y)) * base * z, z, true);
  }, [foco, base]);   // eslint-disable-line react-hooks/exhaustive-deps

  const estado = new Map(mesas.map(m => [m.mesaId, m]));
  return <View ref={clique.ref} {...gesto.panHandlers} onLayout={e => setCaixa({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    style={[{ flex: 1, overflow: 'hidden', backgroundColor: c.plFundo, alignItems: 'center', justifyContent: 'center' }, Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as object) : null]}>
    {base > 0 && <Animated.View style={{ width: w, height: h, transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: esc }] }}>
      <Svg width={w} height={h} viewBox={`${limites.x} ${limites.y} ${limites.w} ${limites.h}`} style={{ position: 'absolute' }} pointerEvents="none">
        <Polygon points={pts(piso.contorno)} fill={c.piso} stroke={c.parede} strokeWidth={14} strokeLinejoin="round" />
        {(piso.setores ?? []).map(s => <Polygon key={s.id} points={pts(s.poligono)} fill={s.cor} fillOpacity={.1} />)}
        {(piso.elementos ?? []).map(e => <Elemento key={e.id} e={e} c={c} />)}
        {desenhos.map(m => {
          const d = m.desenho, e = estado.get(m.mesaId);
          if (!d || !e) return null;
          const on = acesa(e), cor = COR_STATUS[e.status], redonda = d.forma === 'redonda' || d.forma === 'oval';
          return <G key={m.mesaId} transform={`translate(${d.x} ${d.y}) rotate(${d.rot ?? 0})`} opacity={on ? 1 : .3}>
            {cadeiras(d).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={13} fill={on && i < e.qtdPessoas ? cor : c.cadeira} />)}
            <Rect x={-d.w / 2} y={-d.h / 2} width={d.w} height={d.h} rx={redonda ? Math.min(d.w, d.h) / 2 : 12} fill={c.mesa} stroke={cor} strokeWidth={7} />
          </G>;
        })}
      </Svg>
      {desenhos.map(m => {
        const d = m.desenho, e = estado.get(m.mesaId);
        if (!d || !e) return null;
        // área de toque de pelo menos 44 px, já descontado o zoom
        const lado = Math.max(d.w, d.h, 44 / (base * zoom)) * base, on = acesa(e), ic = iconeDaMesa(e), tam = Math.max(11, Math.min(22, d.h * base * .5));
        return <Pressable key={m.mesaId} accessibilityRole="button" accessibilityLabel={`Mesa ${m.numero}, ${NOME_STATUS[e.status]}${e.qtdPessoas ? `, ${e.qtdPessoas} pessoas` : ''}${e.minutos ? `, ${dur(e.minutos)}` : ''}`} onPress={() => onMesa(e)} onLongPress={() => onSegurar(e)} delayLongPress={420}
          style={{ position: 'absolute', left: (d.x - limites.x) * base - lado / 2, top: (d.y - limites.y) * base - lado / 2, width: lado, height: lado, alignItems: 'center', justifyContent: 'center', opacity: on ? 1 : .4 }}>
          <Txt t={tam} peso="x" maxFontSizeMultiplier={1}>{m.numero}</Txt>
          {ic && on && <Selo icone={ic[0]} cor={ic[1]} base={base} d={d} lado={lado} />}
        </Pressable>;
      })}
    </Animated.View>}
    <View style={{ position: 'absolute', right: 10, bottom: 14, gap: 8 }}>
      {([[ZoomIn, 'Aproximar', () => aplicar(agora.current.x * 1.4, agora.current.y * 1.4, agora.current.z * 1.4, true)], [ZoomOut, 'Afastar', () => aplicar(agora.current.x / 1.4, agora.current.y / 1.4, agora.current.z / 1.4, true)], [Maximize, 'Ver o andar todo', () => aplicar(0, 0, 1, true)]] as [LucideIcon, string, () => void][]).map(([I, r, f]) =>
        <Pressable key={r} accessibilityRole="button" accessibilityLabel={r} onPress={f} style={{ width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln }}><I size={18} color={c.ink} /></Pressable>)}
    </View>
  </View>;
}

function Selo({ icone: Icone, cor, base, d, lado }: { icone: LucideIcon; cor: string; base: number; d: DesenhoMesa; lado: number }) {
  return <View style={{ position: 'absolute', left: lado / 2 + d.w * base / 2 - 9, top: lado / 2 - d.h * base / 2 - 9, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: cor }}><Icone size={11} color="#fff" /></View>;
}
