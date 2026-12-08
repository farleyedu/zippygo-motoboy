// "Hoje você vai trabalhar como?" (quem tem as duas funções) e a troca de modo pedida em "Eu".
import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Bike, ChevronRight, UtensilsCrossed } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useAuth } from '../src/contexts/AuthContext';
import { useOperationalSession } from '../src/contexts/OperationalSessionContext';
import { useEquipe } from '../src/equipe/EquipeContext';
import { useEntrarMotoboy } from '../src/equipe/useEntrarMotoboy';
import { ehModo, lojasDoModo, Modo, ROTULO_MODO } from '../src/equipe/modos';
import { Avatar, Button, Feedback, Field, Screen } from '../src/ui/Kit';
import { useZippyTheme } from '../src/ui/theme';

const COR: Record<Modo, string> = { garcom: '#FF7A00', motoboy: '#E5304F' };
const ICONE: Record<Modo, LucideIcon> = { garcom: UtensilsCrossed, motoboy: Bike };
const primeiro = (nome: string) => nome.trim().split(/\s+/)[0] || nome;

export default function ModoScreen() {
  const { para } = useLocalSearchParams<{ para?: string }>();
  return ehModo(para) ? <TrocarModo para={para} /> : <EscolherModo />;
}

function EscolherModo() {
  const equipe = useEquipe(), router = useRouter(), motoboy = useEntrarMotoboy(), { colors } = useZippyTheme();
  const [lembrar, setLembrar] = useState(true), [erro, setErro] = useState(''), [abrindo, setAbrindo] = useState<Modo | null>(null);
  const p = equipe.pendente;
  if (!p) return <Redirect href="/(auth)/login" />;
  const loja = lojasDoModo(p.lojas, 'garcom')[0]?.loja || 'da loja';
  const ocupado = !!abrindo || motoboy.ocupado;

  const escolher = async (modo: Modo) => {
    if (ocupado) return;
    setErro(''); setAbrindo(modo);
    try {
      await equipe.lembrar(lembrar ? modo : null);
      if (modo === 'motoboy') { await motoboy.entrar(); return; }
      const r = await equipe.abrirGarcom();
      if (r.ok) router.replace('/(garcom)/agora'); else setErro(r.erro);
    } finally { setAbrindo(null); }
  };

  return <Screen>
    <Pressable accessibilityRole="button" disabled={ocupado} onPress={() => { equipe.esquecerPendente(); router.replace('/(auth)/login'); }} style={s.voltar} hitSlop={8}>
      <ArrowLeft size={16} color={colors.muted} /><Text style={[s.voltarTxt, { color: colors.muted }]}>Não sou {primeiro(p.conta.nome)}</Text>
    </Pressable>
    <View style={s.oi}>
      <Avatar name={p.conta.nome} />
      <Text accessibilityRole="header" style={[s.titulo, { color: colors.ink }]}>Hoje você vai trabalhar como?</Text>
      <Text style={[s.sub, { color: colors.muted }]}>Oi, {primeiro(p.conta.nome)}. Escolha o que vai fazer neste turno.</Text>
    </View>
    <View style={{ gap: 12 }}>
      <CartaoModo modo="garcom" texto={`Atender as mesas da ${loja}`} carregando={abrindo === 'garcom'} desligado={ocupado} onPress={() => void escolher('garcom')} />
      <CartaoModo modo="motoboy" texto="Fazer entregas" carregando={abrindo === 'motoboy' || motoboy.ocupado} desligado={ocupado} onPress={() => void escolher('motoboy')} />
    </View>
    <View style={[s.lembrar, { borderColor: colors.line, backgroundColor: colors.card }]}>
      <Text style={[s.lembrarTxt, { color: colors.ink }]}>Lembrar minha escolha</Text>
      <Switch accessibilityLabel="Lembrar minha escolha" value={lembrar} onValueChange={setLembrar} disabled={ocupado} trackColor={{ true: COR.garcom, false: colors.line }} thumbColor="#fff" />
    </View>
    {erro || motoboy.erro ? <View style={{ marginTop: 14 }}><Feedback title="Não foi possível entrar" message={erro || motoboy.erro} /></View> : null}
    {motoboy.dialogo}
  </Screen>;
}

function CartaoModo({ modo, texto, onPress, carregando, desligado }: { modo: Modo; texto: string; onPress: () => void; carregando?: boolean; desligado?: boolean }) {
  const { colors } = useZippyTheme(), Icone = ICONE[modo], cor = COR[modo];
  return <Pressable accessibilityRole="button" accessibilityLabel={`${ROTULO_MODO[modo]}: ${texto}`} accessibilityState={{ busy: carregando, disabled: desligado }} disabled={desligado} onPress={onPress}
    style={({ pressed }) => [s.cartao, { backgroundColor: colors.card, borderColor: colors.line, opacity: desligado && !carregando ? .6 : pressed ? .85 : 1 }]}>
    <View style={[s.cartaoIc, { backgroundColor: cor + '1f' }]}><Icone size={34} color={cor} /></View>
    <View style={{ flex: 1 }}>
      <Text style={[s.cartaoTit, { color: colors.ink }]}>{ROTULO_MODO[modo]}</Text>
      <Text style={[s.cartaoTxt, { color: colors.muted }]}>{carregando ? 'Entrando…' : texto}</Text>
    </View>
    <ChevronRight size={20} color={colors.muted} />
  </Pressable>;
}

/** Troca pedida em "Eu": confirma a senha e abre o outro modo. */
function TrocarModo({ para }: { para: Modo }) {
  const equipe = useEquipe(), auth = useAuth(), router = useRouter(), motoboy = useEntrarMotoboy(), { colors } = useZippyTheme();
  const [senha, setSenha] = useState(''), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
  const turno = useOperationalSession();
  const email = equipe.garcom?.conta.email || auth.user?.email || '';
  if (!email) return <Redirect href="/(auth)/login" />;
  // Com turno de entregas aberto, primeiro encerra (o motoboy já faz isso em Turno).
  if (para === 'garcom' && turno.session) return <Screen>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.voltar} hitSlop={8}>
      <ArrowLeft size={16} color={colors.muted} /><Text style={[s.voltarTxt, { color: colors.muted }]}>Voltar</Text>
    </Pressable>
    <View style={s.oi}>
      <Text accessibilityRole="header" style={[s.titulo, { color: colors.ink }]}>Seu turno de entregas está aberto</Text>
      <Text style={[s.sub, { color: colors.muted }]}>Encerre o turno antes de ir para as mesas.</Text>
    </View>
    <Button onPress={() => router.replace('/turno')}>Ver meu turno</Button>
  </Screen>;
  const trabalhando = ocupado || motoboy.ocupado;

  const trocar = async () => {
    if (trabalhando) return;
    if (!senha.trim()) { setErro('Digite a sua senha.'); return; }
    setErro(''); setOcupado(true);
    try {
      const r = await equipe.entrar(email, senha, true, para);
      if (typeof r === 'object') { setErro(r.erro || 'Senha não confere. Confira e tente de novo.'); return; }
      if (para === 'motoboy') { await motoboy.entrar(); return; }
      const g = await equipe.abrirGarcom();
      if (!g.ok) { setErro(g.erro); return; }
      // O turno de entregas já foi encerrado em "Eu"; agora a conta de motoboy sai deste aparelho.
      if (auth.user) await auth.signOut();
      router.replace('/(garcom)/agora');
    } finally { setOcupado(false); }
  };

  return <Screen>
    <Pressable accessibilityRole="button" disabled={trabalhando} onPress={() => { equipe.esquecerPendente(); router.back(); }} style={s.voltar} hitSlop={8}>
      <ArrowLeft size={16} color={colors.muted} /><Text style={[s.voltarTxt, { color: colors.muted }]}>Voltar</Text>
    </Pressable>
    <View style={s.oi}>
      <View style={[s.cartaoIc, { backgroundColor: COR[para] + '1f' }]}>{React.createElement(ICONE[para], { size: 34, color: COR[para] })}</View>
      <Text accessibilityRole="header" style={[s.titulo, { color: colors.ink }]}>Trabalhar como {ROTULO_MODO[para]}</Text>
      <Text style={[s.sub, { color: colors.muted }]}>Para trocar, confirme a senha de {email}.</Text>
    </View>
    <Field label="Senha" value={senha} onChangeText={setSenha} placeholder="Sua senha" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" editable={!trabalhando} returnKeyType="go" onSubmitEditing={() => void trocar()} />
    {erro || motoboy.erro ? <View style={{ marginTop: 14 }}><Feedback title="Não foi possível trocar" message={erro || motoboy.erro} /></View> : null}
    <View style={{ marginTop: 18 }}><Button onPress={() => void trocar()} loading={trabalhando} disabled={trabalhando}>{`Trabalhar como ${ROTULO_MODO[para]}`}</Button></View>
    {motoboy.dialogo}
  </Screen>;
}

const s = StyleSheet.create({
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  voltarTxt: { fontFamily: 'ManropeExtraBold', fontSize: 12 },
  oi: { alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 22 },
  titulo: { fontFamily: 'ManropeExtraBold', fontSize: 22, letterSpacing: -.6, textAlign: 'center', marginTop: 6 },
  sub: { fontFamily: 'Manrope', fontSize: 13, lineHeight: 20, textAlign: 'center' },
  cartao: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: 1, minHeight: 96 },
  cartaoIc: { width: 60, height: 60, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cartaoTit: { fontFamily: 'ManropeExtraBold', fontSize: 17 },
  cartaoTxt: { fontFamily: 'Manrope', fontSize: 12, lineHeight: 18, marginTop: 3 },
  lembrar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, paddingHorizontal: 16, minHeight: 56, borderRadius: 14, borderWidth: 1 },
  lembrarTxt: { flex: 1, fontFamily: 'ManropeExtraBold', fontSize: 13 },
});
