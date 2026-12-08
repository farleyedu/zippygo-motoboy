// Peças do app do garçom: texto com tamanho ajustável, botões, pílulas, folha, aviso com desfazer, faixa e o lêmure.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextProps, View, ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, BrushCleaning, Check, CircleAlert, Clock, CreditCard, HandPlatter, Info, LucideIcon, Smartphone, X } from 'lucide-react-native';
import { useGarcom } from './GarcomContext';
import { CorTempo, haQuanto, primeiro } from './regras';
import { COR, Cores, F, useCores } from './tema';

export const ICONES: Record<string, LucideIcon> = { prato: HandPlatter, sino: Bell, conta: CreditCard, pedidos: Smartphone, check: Check, vassoura: BrushCleaning };

type TxtProps = TextProps & { t?: number; peso?: 'n' | 'x'; cor?: string; mu?: boolean };
/** Texto com a letra do ajuste (normal ou grande). */
export function Txt({ t = 13, peso = 'n', cor, mu, style, ...p }: TxtProps) {
  const { c } = useCores(), grande = useGarcom().ajustes.letra === 'grande', tam = grande ? Math.round(t * 1.15) : t;
  return <Text maxFontSizeMultiplier={1.4} {...p} style={[{ fontFamily: peso === 'x' ? F.x : F.n, fontSize: tam, lineHeight: Math.round(tam * 1.36), color: cor ?? (mu ? c.mu : c.ink) }, style]} />;
}

type BotaoProps = { rotulo: string; icone?: LucideIcon; cor?: string; tipo?: 'pri' | 'fan' | 'perigo' | 'sec'; onPress: () => void; carregando?: boolean; desligado?: boolean; alto?: number; style?: ViewStyle; rotuloLeitor?: string };
export function Botao({ rotulo, icone: Icone, cor, tipo = 'pri', onPress, carregando, desligado, alto = 48, style, rotuloLeitor }: BotaoProps) {
  const { c } = useCores();
  const fundo = tipo === 'pri' ? cor ?? c.ac : tipo === 'perigo' ? c.badBg : tipo === 'sec' ? c.hover : 'transparent';
  const claro = !cor || cor === c.ac || cor === COR.ac || cor === COR.warn;
  const tinta = tipo === 'pri' ? (claro ? c.onAc : '#fff') : tipo === 'perigo' ? c.badInk : c.ink;
  return <Pressable accessibilityRole="button" accessibilityLabel={rotuloLeitor ?? rotulo} accessibilityState={{ disabled: !!desligado, busy: !!carregando }} disabled={desligado || carregando} onPress={onPress}
    style={({ pressed }) => [{ minHeight: alto, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: fundo, opacity: desligado ? .5 : pressed ? .8 : 1 }, style]}>
    {carregando ? <ActivityIndicator size="small" color={tinta} /> : Icone ? <Icone size={18} color={tinta} /> : null}
    <Txt t={14} peso="x" cor={tinta} numberOfLines={1} style={{ flexShrink: 1 }}>{rotulo}</Txt>
  </Pressable>;
}

export function Cartao({ children, style, borda, lado = 'topo' }: { children: React.ReactNode; style?: ViewStyle; borda?: string; lado?: 'topo' | 'esq' }) {
  const { c, dark } = useCores();
  const faixa: ViewStyle | null = borda ? (lado === 'topo' ? { borderTopWidth: 3, borderTopColor: borda } : { borderLeftWidth: 3, borderLeftColor: borda }) : null;
  return <View style={[{ borderRadius: 18, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, padding: 12, overflow: 'hidden', boxShadow: dark ? undefined : c.sombra }, faixa, style]}>{children}</View>;
}

export function tintaTempo(cor: CorTempo, c: Cores): [string, string] {
  return cor === 'verde' ? [c.okBg, c.okInk] : cor === 'amarelo' ? [c.warnBg, c.warnInk] : [c.badBg, c.badInk];
}
export function Tempo({ min, cor, texto }: { min: number; cor: CorTempo | 'neutro'; texto?: string }) {
  const { c } = useCores(), [fundo, tinta] = cor === 'neutro' ? [c.hover, c.mu] : tintaTempo(cor, c);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, backgroundColor: fundo }}>
    <Clock size={12} color={tinta} /><Txt t={11.5} peso="x" cor={tinta}>{texto ?? haQuanto(min)}</Txt>
  </View>;
}

export function Pilula({ texto, tom = 'neutro' }: { texto: string; tom?: 'ok' | 'aviso' | 'ruim' | 'neutro' }) {
  const { c } = useCores(), [f, t] = tom === 'ok' ? [c.okBg, c.okInk] : tom === 'aviso' ? [c.warnBg, c.warnInk] : tom === 'ruim' ? [c.badBg, c.badInk] : [c.hover, c.mu];
  return <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20, backgroundColor: f }}><Txt t={11.5} peso="x" cor={t}>{texto}</Txt></View>;
}

export function Tile({ icone: Icone, cor, tam = 34 }: { icone: LucideIcon; cor: string; tam?: number }) {
  return <View style={{ width: tam, height: tam, borderRadius: tam * .3, backgroundColor: cor + '26', alignItems: 'center', justifyContent: 'center' }}><Icone size={tam * .52} color={cor} /></View>;
}

export function Foto({ uri, nome, tam = 46 }: { uri: string | null | undefined; nome: string; tam?: number }) {
  const { c } = useCores(), [falhou, setFalhou] = useState(false), raio = tam * .28;
  if (uri && !falhou) return <Image accessibilityIgnoresInvertColors accessibilityLabel={nome} source={{ uri }} onError={() => setFalhou(true)} style={{ width: tam, height: tam, borderRadius: raio, backgroundColor: c.rs }} />;
  return <View style={{ width: tam, height: tam, borderRadius: raio, backgroundColor: c.acBg, alignItems: 'center', justifyContent: 'center' }}><HandPlatter size={tam * .5} color={c.acInk} /></View>;
}
export function Fotos({ itens, tam = 46, max = 3 }: { itens: readonly { nome: string; foto: string | null }[]; tam?: number; max?: number }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    {itens.slice(0, max).map((i, k) => <View key={k} style={{ marginLeft: k ? -tam * .35 : 0 }}><Foto uri={i.foto} nome={i.nome} tam={tam} /></View>)}
    {itens.length > max && <Txt t={12} peso="x" mu style={{ marginLeft: 4 }}>+{itens.length - max}</Txt>}
  </View>;
}

const CORES_AV = ['#3b82f6', '#0ea5b7', '#8b5cf6', '#e5304f', '#12b76a', '#ff7a00'];
export function Avatar({ nome, tam = 34 }: { nome: string; tam?: number }) {
  let h = 0;
  for (const x of nome) h = (h * 31 + x.charCodeAt(0)) >>> 0;
  const ini = nome.trim().split(/\s+/).filter(Boolean).map(p => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
  return <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: CORES_AV[h % CORES_AV.length], alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: F.x, fontSize: tam * .36, color: '#fff' }}>{ini || '?'}</Text></View>;
}

/** O lêmure da Zippy (mesmas formas do painel). */
export function Lemure({ tam = 64 }: { tam?: number }) {
  return <Svg width={tam} height={tam} viewBox="0 0 120 120">
    <Ellipse cx="25" cy="36" rx="19" ry="20" fill="#d9d9df" /><Ellipse cx="95" cy="36" rx="19" ry="20" fill="#d9d9df" />
    <Ellipse cx="26" cy="38" rx="10" ry="11" fill="#4a4a54" /><Ellipse cx="94" cy="38" rx="10" ry="11" fill="#4a4a54" />
    <Ellipse cx="17" cy="80" rx="9" ry="7" fill="#f7f7f9" /><Ellipse cx="103" cy="80" rx="9" ry="7" fill="#f7f7f9" /><Ellipse cx="60" cy="70" rx="45" ry="40" fill="#f7f7f9" />
    <Path d="M51 33Q60 29 69 33Q66 42 60 44Q54 42 51 33Z" fill="#4a4a54" /><Ellipse cx="41" cy="68" rx="17" ry="16" fill="#2c2c34" /><Ellipse cx="79" cy="68" rx="17" ry="16" fill="#2c2c34" />
    <Circle cx="42" cy="68" r="12" fill="#FF8A1F" /><Circle cx="78" cy="68" r="12" fill="#FF8A1F" /><Circle cx="42" cy="69" r="7.5" fill="#1a1a1f" /><Circle cx="78" cy="69" r="7.5" fill="#1a1a1f" />
    <Circle cx="38.5" cy="64.5" r="4.2" fill="#fff" /><Circle cx="74.5" cy="64.5" r="4.2" fill="#fff" /><Ellipse cx="60" cy="89" rx="12" ry="9" fill="#fff" /><Ellipse cx="60" cy="84.5" rx="4.6" ry="3.3" fill="#26262c" />
    <Path d="M54 90Q57 94 60 90Q63 94 66 90" stroke="#26262c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </Svg>;
}

export function Vazio({ titulo, texto, acao, rotulo, tam = 72 }: { titulo: string; texto: string; acao?: () => void; rotulo?: string; tam?: number }) {
  return <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, gap: 6 }}>
    <Lemure tam={tam} /><Txt t={16} peso="x" accessibilityRole="header" style={{ textAlign: 'center' }}>{titulo}</Txt><Txt mu style={{ textAlign: 'center' }}>{texto}</Txt>
    {acao && <Botao rotulo={rotulo ?? 'Tentar de novo'} onPress={acao} style={{ marginTop: 10, minWidth: 180 }} />}
  </View>;
}

export function Secao({ titulo, n, icone: Icone }: { titulo: string; n?: number; icone?: LucideIcon }) {
  const { c } = useCores();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, marginHorizontal: 2 }}>
    {Icone && <Icone size={15} color={c.mu} />}
    <Txt t={Icone ? 14 : 11.5} peso="x" mu={!Icone} accessibilityRole="header" style={Icone ? undefined : { letterSpacing: .7, textTransform: 'uppercase' }}>{titulo}</Txt>
    {n != null && <View style={{ paddingHorizontal: 7, borderRadius: 20, backgroundColor: c.hover }}><Txt t={11.5} peso="x" mu>{n}</Txt></View>}
  </View>;
}

export function Segmentos<T extends string>({ valor, opcoes, onChange }: { valor: T; opcoes: { valor: T; rotulo: string; icone?: LucideIcon }[]; onChange: (v: T) => void }) {
  const { c } = useCores();
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderRadius: 14, backgroundColor: c.rs, borderWidth: 1, borderColor: c.ln, padding: 3, gap: 3 }}>
    {opcoes.map(o => {
      const on = valor === o.valor;
      return <Pressable key={o.valor} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.valor)} style={{ flex: 1, minHeight: 40, paddingHorizontal: 8, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: on ? c.sf : 'transparent' }}>
        {o.icone && <o.icone size={15} color={on ? c.ink : c.mu} />}<Txt t={13} peso="x" cor={on ? c.ink : c.mu}>{o.rotulo}</Txt>
      </Pressable>;
    })}
  </View>;
}

export function Linha({ icone, cor, titulo, texto, direita, onPress, ultima }: { icone: LucideIcon; cor: string; titulo: string; texto?: string | null; direita?: React.ReactNode; onPress?: () => void; ultima?: boolean }) {
  const { c } = useCores();
  const dentro = <><Tile icone={icone} cor={cor} tam={32} /><View style={{ flex: 1, minWidth: 0 }}><Txt t={14} peso="x">{titulo}</Txt>{!!texto && <Txt t={12} mu>{texto}</Txt>}</View>{direita}</>;
  const est: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: ultima ? 0 : 1, borderBottomColor: c.ln };
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [est, { opacity: pressed ? .7 : 1 }]}>{dentro}</Pressable> : <View style={est}>{dentro}</View>;
}
export function Chave({ valor, onChange, rotulo }: { valor: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  const { c } = useCores();
  return <Switch accessibilityLabel={rotulo} value={valor} onValueChange={onChange} trackColor={{ true: c.ac, false: c.mesaBorda }} thumbColor="#fff" {...(Platform.OS === 'web' ? ({ activeThumbColor: '#fff' } as object) : {})} />;
}

/** Folha que sobe de baixo (nunca uma por cima da outra: quem precisa de passos troca o conteúdo). */
export function Folha({ aberta, titulo, texto, onFechar, children, rodape, fechar = 'Fechar' }: { aberta: boolean; titulo: string; texto?: string; onFechar: () => void; children: React.ReactNode; rodape?: React.ReactNode; fechar?: string }) {
  const { c, reduz } = useCores(), insets = useSafeAreaInsets();
  return <Modal visible={aberta} transparent animationType={reduz ? 'none' : 'slide'} onRequestClose={onFechar} statusBarTranslucent>
    <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
      <Pressable accessibilityLabel="Fechar" onPress={onFechar} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(5,8,11,.55)' }]} />
      <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 520, maxHeight: '86%', backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 10 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 4, backgroundColor: c.mesaBorda, marginBottom: 8 }} />
        <View style={{ paddingHorizontal: 18, paddingBottom: 8 }}><Txt t={18} peso="x" accessibilityRole="header">{titulo}</Txt>{!!texto && <Txt t={12.5} mu>{texto}</Txt>}</View>
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, gap: 10 }}>{children}</ScrollView>
        <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 14), gap: 8 }}>{rodape}<Botao rotulo={fechar} tipo="fan" onPress={onFechar} alto={46} /></View>
      </View>
      {aberta && <AvisoNaTela noTopo />}
    </View>
  </Modal>;
}

/** "Passar para…": só colegas com ponto aberto. */
export function FolhaColegas({ aberta, titulo, texto, onFechar, onEscolher }: { aberta: boolean; titulo: string; texto: string; onFechar: () => void; onEscolher: (id: string, nome: string) => void }) {
  const { c } = useCores(), colegas = useGarcom().retrato?.resumo.colegas ?? [];
  return <Folha aberta={aberta} titulo={titulo} texto={texto} onFechar={onFechar} fechar="Voltar">
    {!colegas.length && <Vazio titulo="Ninguém com ponto agora" texto="Quando um colega bater o ponto, ele aparece aqui." tam={52} />}
    {colegas.map(g => <Pressable key={g.pessoaId} accessibilityRole="button" onPress={() => onEscolher(g.pessoaId, primeiro(g.nome))} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, padding: 10, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, opacity: pressed ? .7 : 1 })}>
      <Avatar nome={g.nome} tam={42} />
      <View style={{ flex: 1 }}><Txt t={15} peso="x">{primeiro(g.nome)}</Txt><Txt t={12} mu>{g.mesas === 1 ? '1 mesa' : `${g.mesas} mesas`}{g.pausa ? ' · em pausa' : ''}</Txt></View>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: g.pausa ? COR.warn : COR.ok }} />
    </Pressable>)}
  </Folha>;
}

/** Motivo em botões: usado em recusar e pausar. */
export function FolhaMotivo({ aberta, titulo, texto, sugestoes, obrigatorio, ok, perigo, onFechar, onOk }: { aberta: boolean; titulo: string; texto: string; sugestoes: string[]; obrigatorio?: boolean; ok: string; perigo?: boolean; onFechar: () => void; onOk: (motivo: string | null) => void }) {
  const { c } = useCores(), [m, setM] = useState<string | null>(null);
  useEffect(() => { if (aberta) setM(null); }, [aberta]);
  return <Folha aberta={aberta} titulo={titulo} texto={texto} onFechar={onFechar} fechar="Voltar" rodape={<Botao rotulo={ok} tipo={perigo ? 'perigo' : 'pri'} desligado={obrigatorio && !m} onPress={() => onOk(m)} />}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {sugestoes.map(s => <Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: m === s }} onPress={() => setM(m === s ? null : s)} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', borderWidth: 1.5, borderColor: m === s ? c.ac : c.ln, backgroundColor: m === s ? c.acBg : c.sf }}><Txt t={13.5} peso="x" cor={m === s ? c.acInk : c.ink}>{s}</Txt></Pressable>)}
    </View>
  </Folha>;
}

/** Aviso com desfazer, em cima da barra de abas (ou no topo, por cima de uma folha aberta). */
export function AvisoNaTela({ acima = 0, noTopo }: { acima?: number; noTopo?: boolean }) {
  const insets = useSafeAreaInsets(), g = useGarcom(), { c, reduz } = useCores(), y = useRef(new Animated.Value(20)).current, a = g.aviso;
  useEffect(() => { if (!a) return; y.setValue(reduz ? 0 : 20); Animated.timing(y, { toValue: 0, duration: reduz ? 0 : 180, useNativeDriver: Platform.OS !== 'web' }).start(); }, [a?.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!a) return null;
  const cor = a.tom === 'ok' ? COR.ok : a.tom === 'ruim' ? COR.bad : a.tom === 'aviso' ? COR.warn : COR.info, Icone = a.tom === 'ok' ? Check : a.tom === 'info' ? Info : CircleAlert;
  return <Animated.View accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ position: 'absolute', left: 12, right: 12, ...(noTopo ? { top: insets.top + 10 } : { bottom: acima + 22 }), alignItems: 'center', transform: [{ translateY: y }], zIndex: 50 }}>
    <View style={{ width: '100%', maxWidth: 480, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingLeft: 14, paddingRight: 6, borderRadius: 16, backgroundColor: '#1d2630', borderWidth: 1, borderColor: 'rgba(255,255,255,.14)', boxShadow: '0 10px 26px rgba(0,0,0,.4)' }}>
      <Icone size={18} color={cor} /><Txt t={13.5} cor="#e7edf3" style={{ flex: 1, paddingVertical: 10 }}>{a.texto}</Txt>
      {a.acao && <Pressable accessibilityRole="button" onPress={a.acao.fn} style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' }}><Txt t={14} peso="x" cor={c.ac}>{a.acao.rotulo}</Txt></Pressable>}
    </View>
  </Animated.View>;
}

/** Faixa no topo (não é janela): o aviso já traz a ação, some sozinha e a tarefa fica em Agora. */
export function FaixaNoTopo() {
  const g = useGarcom(), { c } = useCores(), insets = useSafeAreaInsets(), f = g.faixa;
  if (!f) return null;
  const Icone = ICONES[f.icone] ?? Bell;
  return <View accessibilityLiveRegion="assertive" style={{ position: 'absolute', top: insets.top + 6, left: 10, right: 10, alignItems: 'center', zIndex: 60 }}>
    <View style={{ width: '100%', maxWidth: 500, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingVertical: 6, paddingRight: 2, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1, borderColor: f.cor, boxShadow: '0 12px 28px rgba(0,0,0,.35)' }}>
      <Tile icone={Icone} cor={f.cor} tam={34} />
      <View style={{ flex: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}><Txt t={13.5} peso="x">{f.titulo}</Txt>{!!f.texto && <Txt t={12} mu>{f.texto}</Txt>}</View>
      {f.rotulo && <Pressable accessibilityRole="button" onPress={() => { g.fecharFaixa(); f.fn?.(); }} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', backgroundColor: f.cor }}><Txt t={13.5} peso="x" cor={f.cor === COR.warn || f.cor === COR.ac ? c.onAc : '#fff'}>{f.rotulo}</Txt></Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={g.fecharFaixa} style={{ width: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><X size={16} color={c.mu} /></Pressable>
    </View>
  </View>;
}

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' });
type LinhaPapel = [string, string, boolean?] | '-';
/** Cartão de papel (ponto, turno), sempre claro como papel de verdade. */
export function Papel({ chamada, titulo, sub, linhas, carimbo, corCarimbo = COR.ok, rodape }: { chamada: string; titulo: string; sub?: string; linhas: LinhaPapel[]; carimbo?: string | null; corCarimbo?: string; rodape?: string }) {
  return <View style={{ backgroundColor: '#fbfaf5', borderRadius: 4, padding: 16, overflow: 'hidden' }}>
    <Text style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 1.8, color: '#6f7276', textAlign: 'center', textTransform: 'uppercase' }}>{chamada}</Text>
    <Text accessibilityRole="header" style={{ fontFamily: MONO, fontSize: 18, lineHeight: 26, fontWeight: '800', color: '#15181c', textAlign: 'center', marginTop: 4 }}>{titulo}</Text>
    {!!sub && <Text style={{ fontFamily: MONO, fontSize: 11, color: '#6f7276', textAlign: 'center', marginBottom: 6 }}>{sub}</Text>}
    {!!carimbo && <View style={{ alignSelf: 'center', marginBottom: 8, borderWidth: 2, borderColor: corCarimbo, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2, transform: [{ rotate: '-5deg' }] }}><Text style={{ fontFamily: MONO, fontSize: 12, fontWeight: '800', letterSpacing: 1, color: corCarimbo }}>{carimbo}</Text></View>}
    {linhas.map((l, i) => (l === '-' ? <View key={i} style={{ borderTopWidth: 1, borderColor: '#d9d7cf', marginVertical: 8 }} />
      : <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <Text style={{ fontFamily: MONO, fontSize: 12, lineHeight: 20, color: l[2] ? '#15181c' : '#5c5f63', fontWeight: l[2] ? '700' : '400', flexShrink: 1 }}>{l[0]}</Text>
        <Text style={{ fontFamily: MONO, fontSize: 12, lineHeight: 20, color: '#15181c', fontWeight: l[2] ? '700' : '500' }}>{l[1]}</Text>
      </View>))}
    {!!rodape && <Text style={{ fontFamily: MONO, fontSize: 11, color: '#6f7276', textAlign: 'center', marginTop: 8 }}>{rodape}</Text>}
  </View>;
}
