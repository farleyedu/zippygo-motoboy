// Entrada do turno: o relógio, o cartão de ponto e o que já espera por você. Bater o ponto é o primeiro gesto.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, Clock, Map as IconeMapa, Zap } from 'lucide-react-native';
import { useEquipe } from '../equipe/EquipeContext';
import { TrocarModoCartao } from '../equipe/TrocarModoLinha';
import { vibrar } from './avisos';
import { useGarcom } from './GarcomContext';
import { Botao, Lemure, Papel, Secao, Txt } from './pecas';
import { plural, primeiro, resumoDaEntrada } from './regras';
import { EstadoDaTela, hora } from './Tela';
import { COR, COR_STATUS, useCores } from './tema';

export function Entrada({ onSeguir }: { onSeguir: () => void }) {
  const g = useGarcom(), equipe = useEquipe(), router = useRouter(), { c, dark } = useCores(), insets = useSafeAreaInsets();
  const [agora, setAgora] = useState(() => new Date()), [batendo, setBatendo] = useState(false), [erro, setErro] = useState(''), [trocando, setTrocando] = useState(false);
  useEffect(() => { const id = setInterval(() => setAgora(new Date()), 5000); return () => clearInterval(id); }, []);
  const estado = EstadoDaTela(), sessao = equipe.garcom!, r = g.retrato, ponto = r?.ponto?.aberto ?? null, semPonto = !!sessao.loja.semPonto;
  const resumo = r ? resumoDaEntrada(r, g.agora) : null, nome = r?.resumo.nome ?? sessao.conta.nome;
  const espera = resumo ? resumo.pedidos + resumo.chamados + resumo.prontos : 0, outras = (sessao.lojas ?? []).filter(l => l.id !== sessao.loja.id);

  const bater = async () => {
    setBatendo(true); setErro(''); vibrar([14, 40, 14]);
    // A pergunta do aviso precisa sair do toque (regra do navegador); no celular ela também só aparece aqui.
    if (g.avisosLigados !== 'ligado') void g.ligarAvisos();
    const x = await g.bater('entrar', { modo: 'garcom' });
    setBatendo(false);
    if (!x.ok) { setErro(x.erro); vibrar([60, 40, 60]); } else vibrar();
  };
  const trocar = async (id: string) => { setTrocando(true); setErro(''); const ok = await equipe.trocarLojaGarcom(id); setTrocando(false); if (!ok) setErro('Não foi possível trocar de loja. Tente de novo.'); };

  const partes = resumo ? [plural(resumo.mesas.length, 'mesa', 'mesas'), resumo.pedidos && plural(resumo.pedidos, 'pedido esperando você', 'pedidos esperando você'), resumo.chamados && plural(resumo.chamados, 'chamado', 'chamados'), resumo.prontos && plural(resumo.prontos, 'prato pronto para levar', 'pratos prontos para levar')].filter((x): x is string => !!x) : [];

  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 8, gap: 12, maxWidth: 480, width: '100%', alignSelf: 'center', flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <Pressable accessibilityRole="button" onPress={() => void g.sair()} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' }}><ArrowLeft size={16} color={c.ink} /><Txt peso="x">{ponto || semPonto ? 'Sair' : 'Não sou eu'}</Txt></Pressable>
      <View style={{ alignSelf: 'center', width: 210, paddingTop: 14, paddingBottom: 12, borderRadius: 22, alignItems: 'center', backgroundColor: '#151b22', borderWidth: 1, borderColor: 'rgba(255,255,255,.08)' }}>
        <Txt t={34} peso="x" cor="#ffb36b" style={{ letterSpacing: 1 }}>{hora(agora.getTime())}</Txt>
        <Txt t={11.5} cor="#9aa7b5" style={{ textTransform: 'capitalize' }}>{agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</Txt>
        <View style={{ position: 'absolute', bottom: -6, width: 120, height: 10, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: '#05080b' }} />
      </View>
      {estado ?? <>
        <Papel chamada={semPonto ? sessao.loja.nome : `Cartão de ponto · ${sessao.loja.nome}`} titulo={nome} sub={r?.resumo.papel === 'dono' ? 'Dono' : r?.resumo.papel === 'gerente' ? (semPonto ? 'Gerente' : 'Gerente de salão') : 'Garçom'} carimbo={ponto ? (ponto.estado === 'pausa' ? 'EM PAUSA' : 'EM TURNO') : null} corCarimbo={ponto?.estado === 'pausa' ? COR.warn : COR.ok}
          linhas={[...(semPonto ? [] : [['Entrada', ponto ? ponto.entradaHora : '— : —', !!ponto] as [string, string, boolean], '-' as const]), ['Mesas com você', String(resumo!.mesas.length), true], ['Pessoas sentadas', String(resumo!.pessoas)], ['Pedidos esperando você', String(resumo!.pedidos), resumo!.pedidos > 0], ['Chamados abertos', String(resumo!.chamados), resumo!.chamados > 0]]} />
        <Secao titulo="Suas mesas agora" />
        {resumo!.mesas.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{resumo!.mesas.map(m => <View key={m.mesaId} style={{ minWidth: 42, height: 42, paddingHorizontal: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, borderBottomWidth: 3, borderBottomColor: COR_STATUS[m.status] }}><Txt t={15} peso="x">{m.numero}</Txt>{m.alertas.length > 0 && <View style={{ position: 'absolute', top: -3, right: -3, width: 11, height: 11, borderRadius: 6, backgroundColor: COR.bad, borderWidth: 2, borderColor: c.bg }} />}</View>)}</View>
          : <Txt mu>{semPonto ? 'Você vê o salão todo, sem bater ponto.' : 'Nenhuma mesa com você ainda. Você pega as próximas que abrir.'}</Txt>}
        {ponto && <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 16, backgroundColor: c.okBg }}><Lemure tam={40} /><Txt t={13.5} style={{ flex: 1 }}><Txt t={13.5} peso="x">Bom turno, {primeiro(nome)}! </Txt>Você tem {partes.slice(0, -1).join(', ') + (partes.length > 1 ? ' e ' : '') + partes[partes.length - 1]}.</Txt></View>}
        {ponto && g.avisosLigados && g.avisosLigados !== 'ligado' && <AvisosDesligados />}
        {!ponto && outras.length > 0 && <><Secao titulo="Outra loja" />{outras.map(l => <Botao key={l.id} tipo="sec" rotulo={`Trabalhar em ${l.nome}`} carregando={trocando} onPress={() => void trocar(l.id)} />)}</>}
        {!ponto && <TrocarModoCartao atual="garcom" />}
      </>}
      {!!erro && <View accessibilityRole="alert" style={{ padding: 12, borderRadius: 14, backgroundColor: c.badBg }}><Txt t={13.5} cor={c.badInk}>{erro}</Txt></View>}
    </ScrollView>
    {!estado && <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 18), maxWidth: 480, width: '100%', alignSelf: 'center' }}>
      {ponto || semPonto ? <Botao alto={54} rotulo={espera ? 'Ver o que está esperando' : 'Ir para o salão'} icone={espera ? Zap : IconeMapa} onPress={() => { onSeguir(); router.replace(espera ? '/(garcom)/agora' : '/(garcom)/salao'); }} />
        : <Botao alto={54} rotulo="Bater o ponto" icone={Clock} carregando={batendo} desligado={!g.online} onPress={() => void bater()} />}
      {!ponto && !semPonto && !g.online && <Txt t={12.5} mu style={{ textAlign: 'center', marginTop: 6 }}>O ponto precisa de internet.</Txt>}
    </View>}
  </View>;
}

export function AvisosDesligados() {
  const g = useGarcom(), { c } = useCores(), s = g.avisosLigados;
  const texto = s === 'pedir' ? 'Ligue para o celular vibrar quando o prato ficar pronto.' : s === 'bloqueado' ? 'Os avisos estão bloqueados. Libere nas configurações do aparelho.' : s === 'sem_servidor' ? 'Os avisos com o app fechado ainda não foram ligados pela equipe da Zippy. Com o app aberto, ele vibra.' : 'Este aparelho não recebe avisos com o app fechado. Com o app aberto, ele vibra.';
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: c.warnBg }}><Bell size={18} color={c.warnInk} /><Txt t={13} cor={c.warnInk} style={{ flex: 1 }}>{texto}</Txt>{s === 'pedir' && <Botao alto={44} rotulo="Ligar" onPress={() => void g.ligarAvisos()} />}</View>;
}
