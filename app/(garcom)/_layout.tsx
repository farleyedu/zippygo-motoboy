// Modo Garçom: abas Agora, Salão, ＋ Lançar, Cozinha e Eu. Sem ponto aberto, a entrada ocupa a tela. Lançar ocupa a tela inteira; a mesa mantém as abas.
// Aqui não se pede localização nem se abre turno de entregas.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, Tabs, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChefHat, LayoutGrid, Plus, UserRound, Zap } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useEquipe } from '../../src/equipe/EquipeContext';
import { Feedback, Screen } from '../../src/ui/Kit';
import { COR_GARCOM } from '../../src/equipe/AbaEmBreve';
import { Entrada } from '../../src/garcom/Entrada';
import { FolhaMesa } from '../../src/garcom/FolhasMesa';
import { GarcomProvider, useGarcom } from '../../src/garcom/GarcomContext';
import { AvisoNaTela, FaixaNoTopo } from '../../src/garcom/pecas';
import { FilaEnviada, FimDoTurno } from '../../src/garcom/Tela';
import { useCores } from '../../src/garcom/tema';
import { DadosProvider } from '../../src/garcom/mesa/Dados';
import '../../src/garcom/mesa/registrar';

type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];
const ABAS: Record<string, { rotulo: string; icone: LucideIcon }> = {
  agora: { rotulo: 'Agora', icone: Zap },
  salao: { rotulo: 'Salão', icone: LayoutGrid },
  lancar: { rotulo: 'Lançar pedido', icone: Plus },
  cozinha: { rotulo: 'Cozinha', icone: ChefHat },
  eu: { rotulo: 'Eu', icone: UserRound },
};

function BarraGarcom({ state, navigation }: BottomTabBarProps) {
  const { c } = useCores(), g = useGarcom(), insets = useSafeAreaInsets();
  const rotaAtual = state.routes[state.index], naMesa = rotaAtual?.name === 'mesa/[id]' ? (rotaAtual.params as { id?: string } | undefined)?.id : undefined;
  if (rotaAtual?.name === 'lancar') return null;
  const selo: Record<string, number> = { agora: g.contagem.total, cozinha: g.contagem.levar };
  // Canhoto: o ＋ vai para a ponta esquerda, perto do polegar.
  const rotas = g.ajustes.canhoto ? [...state.routes].sort((a, b) => Number(b.name === 'lancar') - Number(a.name === 'lancar')) : state.routes;
  return <View style={[s.barra, { backgroundColor: c.sf, borderColor: c.ln, paddingBottom: Math.max(insets.bottom, 8) }]}>
    {rotas.map(rota => {
      const aba = ABAS[rota.name]; if (!aba) return null;
      const ativa = rotaAtual?.key === rota.key || (!!naMesa && rota.name === 'salao'), Icone = aba.icone, centro = rota.name === 'lancar';
      const ir = () => { const e = navigation.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true }); if (e.defaultPrevented || rotaAtual?.key === rota.key) return; if (centro) router.navigate({ pathname: '/(garcom)/lancar', params: { mesa: naMesa ?? '', rodada: '' } }); else navigation.navigate(rota.name); };
      if (centro) return <Pressable key={rota.key} accessibilityRole="button" accessibilityLabel={aba.rotulo} onPress={ir} style={s.item}>
        <View style={[s.fab, { backgroundColor: COR_GARCOM }]}><Icone size={28} color="#fff" /></View>
      </Pressable>;
      return <Pressable key={rota.key} accessibilityRole="tab" accessibilityState={{ selected: ativa }} accessibilityLabel={aba.rotulo} onPress={ir} style={s.item}>
        <View><Icone size={22} color={ativa ? c.ac : c.mu} />
          {selo[rota.name] > 0 && <View style={[s.selo, { backgroundColor: rota.name === 'cozinha' ? '#12b76a' : '#e5304f', borderColor: c.sf }]}><Text style={s.seloTxt}>{selo[rota.name] > 9 ? '9+' : selo[rota.name]}</Text></View>}</View>
        <Text style={[s.rotulo, { color: ativa ? c.ac : c.mu }]}>{aba.rotulo}</Text>
      </Pressable>;
    })}
  </View>;
}

export default function GarcomLayout() {
  const equipe = useEquipe();
  if (equipe.carregando) return <Screen><Feedback title="Conferindo seu acesso" loading /></Screen>;
  if (!equipe.garcom) return <Redirect href="/(auth)/login" />;
  // Outra conta ou outra loja: começa do zero, sem misturar o que era da anterior.
  return <GarcomProvider key={`${equipe.garcom.conta.id}|${equipe.garcom.loja.id}`}><Dentro /></GarcomProvider>;
}

function Dentro() {
  const g = useGarcom(), insets = useSafeAreaInsets(), ponto = g.retrato?.ponto?.aberto ?? null;
  // na mesa o aviso sobe para não tapar os botões dela
  const naMesa = usePathname().startsWith('/mesa/');
  // Quem já abriu com ponto entra direto; quem acabou de bater vê o resumo antes de seguir.
  const [passou, setPassou] = useState(false), primeira = useRef(true), semPonto = !!useEquipe().garcom?.loja.semPonto;
  useEffect(() => {
    if (!g.retrato) return;
    if (primeira.current) { primeira.current = false; if (ponto) setPassou(true); }
    if (!ponto && !semPonto) setPassou(false);
  }, [g.retrato, ponto, semPonto]);
  const liberado = passou && (!!ponto || semPonto);
  return <DadosProvider><View style={{ flex: 1 }}>
    {liberado ? <Abas /> : <Entrada onSeguir={() => setPassou(true)} />}
    <FolhaMesa /><FilaEnviada /><FimDoTurno /><AvisoNaTela acima={56 + Math.max(insets.bottom, 8) + (naMesa ? 70 : 0)} />{liberado ? <FaixaNoTopo /> : null}
  </View></DadosProvider>;
}

function Abas() {
  return <Tabs initialRouteName="agora" tabBar={props => <BarraGarcom {...props} />} backBehavior="history" screenOptions={{ headerShown: false }}>
    <Tabs.Screen name="agora" />
    <Tabs.Screen name="salao" />
    <Tabs.Screen name="lancar" />
    <Tabs.Screen name="cozinha" />
    <Tabs.Screen name="eu" />
    <Tabs.Screen name="mesa/[id]" />
  </Tabs>;
}

const s = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, paddingTop: 6 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, minHeight: 48 },
  rotulo: { fontFamily: 'ManropeExtraBold', fontSize: 10 },
  selo: { position: 'absolute', top: -6, right: -11, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 2, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  seloTxt: { fontFamily: 'ManropeExtraBold', fontSize: 9.5, lineHeight: 12, color: '#fff' },
  fab: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: -22, boxShadow: '0 6px 16px #ff7a0055' },
});
