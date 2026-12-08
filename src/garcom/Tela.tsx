// Moldura das abas: contador sempre à vista, cabeçalho com sino e turno, sem internet, puxar para atualizar.
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Bell, Check, CreditCard, HandPlatter, List, LucideIcon, Smartphone, WifiOff } from 'lucide-react-native';
import { Skel, SkeletonLines } from '../ui/Skeleton';
import { useAbaAtual, useGarcom } from './GarcomContext';
import { Avatar, Botao, Cartao, Folha, Papel, Txt, Vazio } from './pecas';
import { dur, durCurta, Grupo, plural } from './regras';
import { COR, useCores } from './tema';

const CONTADOR: { k: Grupo; icone: LucideIcon; cor: string; um: string; varios: string }[] = [
  { k: 'levar', icone: HandPlatter, cor: COR.ok, um: 'levar', varios: 'levar' }, { k: 'chamado', icone: Bell, cor: COR.bad, um: 'chamado', varios: 'chamados' },
  { k: 'conta', icone: CreditCard, cor: COR.warn, um: 'conta', varios: 'contas' }, { k: 'aprovar', icone: Smartphone, cor: COR.ac, um: 'pedido', varios: 'pedidos' },
  { k: 'outras', icone: List, cor: COR.info, um: 'outra', varios: 'outras' },
];

/** 🍽 levar · 🔔 chamados · 💳 contas · 📱 pedidos: tocar mostra só aquele tipo em Agora. */
function Contador() {
  const g = useGarcom(), { c } = useCores(), router = useRouter(), n = g.contagem;
  const base = { minHeight: 48, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, backgroundColor: c.sf, borderBottomWidth: 1, borderBottomColor: c.ln };
  if (!n.total) return <View style={[base, { paddingHorizontal: 16, gap: 7 }]}><Check size={15} color={c.okInk} /><Txt t={13} peso="x" cor={c.okInk}>Tudo em dia</Txt></View>;
  return <View><ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="O que está esperando você" style={{ flexGrow: 0, backgroundColor: c.sf, borderBottomWidth: 1, borderBottomColor: c.ln }} contentContainerStyle={{ flexGrow: 1, minHeight: 48, paddingHorizontal: 8, paddingVertical: 5, alignItems: 'center', gap: 4 }}>
    {CONTADOR.filter(p => p.k !== 'outras' || n.outras).map(p => {
      const q = n[p.k], on = g.filtro === p.k;
      return <Pressable key={p.k} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${q} ${q === 1 ? p.um : p.varios}, tocar para filtrar`} hitSlop={{ top: 5, bottom: 5 }}
        onPress={() => { g.filtrar(on ? null : p.k); router.navigate('/(garcom)/agora'); }}
        style={{ flexGrow: 1, flexShrink: 0, minHeight: 38, paddingHorizontal: 6, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: on ? c.acBg : c.hover, borderWidth: 1.5, borderColor: on ? c.ac : 'transparent', opacity: q || on ? 1 : .55 }}>
        <p.icone size={16} color={p.cor} /><Txt t={15} peso="x">{q}</Txt>{q > 0 && <Txt t={12}>{q === 1 ? p.um : p.varios}</Txt>}
      </Pressable>;
    })}
  </ScrollView></View>;
}

function Cabecalho({ titulo }: { titulo: string }) {
  const g = useGarcom(), { c } = useCores(), router = useRouter(), [sino, setSino] = useState(false);
  const novos = g.registroAvisos.filter(r => r.id > g.vistoAte).length, estado = g.retrato?.ponto?.aberto?.estado, nome = g.retrato?.resumo.nome ?? '';
  return <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 12, paddingTop: 8, paddingBottom: 6, gap: 4 }}>
    <Txt t={20} peso="x" accessibilityRole="header" style={{ flex: 1 }}>{titulo}</Txt>
    <Pressable accessibilityRole="button" accessibilityLabel={novos ? `Notificações, ${novos} novas` : 'Notificações'} onPress={() => { setSino(true); g.verAvisos(); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Bell size={20} color={c.ink} />
      {novos > 0 && <View style={{ position: 'absolute', top: 5, right: 4, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: COR.bad, alignItems: 'center', justifyContent: 'center' }}><Txt t={10} peso="x" cor="#fff">{novos > 9 ? '9+' : novos}</Txt></View>}
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Meu turno" onPress={() => router.navigate('/(garcom)/eu')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Avatar nome={nome || '?'} tam={34} /><View style={{ position: 'absolute', right: 3, bottom: 3, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: c.bg, backgroundColor: estado === 'pausa' ? COR.warn : estado ? COR.ok : '#8592a0' }} />
    </Pressable>
    <Folha aberta={sino} titulo="Notificações" texto="O que aconteceu nas suas mesas" onFechar={() => setSino(false)}>
      {!g.registroAvisos.length && <Vazio titulo="Nada por aqui" texto="Prato pronto, chamado e pedido aparecem aqui quando chegarem." tam={52} />}
      {g.registroAvisos.map(r => <View key={r.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.ln }}><Txt t={12.5} mu>{hora(r.quando)}</Txt><Txt t={13.5} style={{ flex: 1 }}>{r.texto}</Txt></View>)}
    </Folha>
  </View>;
}

export const hora = (t: number | string) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function SemInternet() {
  const g = useGarcom(), { c } = useCores(), [ver, setVer] = useState(false), reconectar = () => { void g.recarregar(); void g.enviarAgora(); };
  if (g.online && !g.fila.length) return null;
  return <>
    {ver && <Folha aberta titulo="Esperando a internet" texto="Nada se perde: vai sozinho, na ordem, e sem repetir." onFechar={() => setVer(false)} rodape={<Botao rotulo="Tentar agora" icone={WifiOff} onPress={() => { setVer(false); reconectar(); }} />}>
      <Cartao style={{ paddingVertical: 4 }}>{g.fila.map(a => <View key={a.chave} style={{ flexDirection: 'row', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.ln }}><Txt t={12.5} mu>{hora(a.quando)}</Txt><Txt t={13.5} style={{ flex: 1 }}>{a.rotulo}</Txt><Txt t={12.5} peso="x" cor={c.warnInk}>na fila</Txt></View>)}</Cartao>
    </Folha>}
    <Pressable accessibilityRole="button" accessibilityLabel={g.fila.length ? 'Ver o que está na fila' : 'Reconectar'} onPress={() => (g.fila.length ? setVer(true) : reconectar())} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, backgroundColor: '#3a2a06' }}>
    <WifiOff size={16} color="#f2bb4d" />
    <Txt t={13} cor="#f7dca0" style={{ flex: 1 }}>{g.online ? 'Enviando' : 'Sem conexão'} · {g.fila.length ? plural(g.fila.length, 'ação na fila', 'ações na fila') : 'mostrando o último que chegou'}</Txt>
    <Txt t={13} peso="x" cor="#f2bb4d">{g.fila.length ? 'Ver' : 'Reconectar'}</Txt>
  </Pressable></>;
}

const FORA: Record<string, [string, string]> = {
  MESAS_DESLIGADO: ['Mesas desligado', 'O dono liga em Configurações › Mesas.'], MODULO_INATIVO: ['Mesas não contratado', 'Fale com o dono da loja.'],
  SEM_PERMISSAO: ['Sem permissão', 'Sua conta não atende mesas nesta loja. Peça ao gerente.'], HTTP_403: ['Sem permissão', 'Sua conta não atende mesas nesta loja. Peça ao gerente.'],
};

/** Carregando, erro e loja desligada, iguais em todas as abas. `null` = pode mostrar o conteúdo. */
export function EstadoDaTela() {
  const g = useGarcom();
  if (g.erro && FORA[g.erro.codigo]) return <Vazio titulo={FORA[g.erro.codigo][0]} texto={FORA[g.erro.codigo][1]} acao={() => void g.recarregar()} />;
  if (g.retrato) return null;
  if (g.erro) return <Vazio titulo={g.erro.codigo === 'REDE' ? 'Sem conexão' : 'Não foi possível carregar'} texto={g.erro.message} acao={() => void g.recarregar()} />;
  return <View accessibilityRole="progressbar" accessibilityLabel="Conferindo o salão" style={{ gap: 12 }}><Skel h={44} r={14} /><Skel h={170} r={20} /><View style={{ flexDirection: 'row', gap: 10 }}><Skel h={112} r={18} style={{ flex: 1 }} /><Skel h={112} r={18} style={{ flex: 1 }} /></View><SkeletonLines lines={2} /></View>;
}

export function Tela({ nome, titulo, children, rola = true }: { nome: string; titulo: string; children: React.ReactNode; rola?: boolean }) {
  const g = useGarcom(), { c, dark } = useCores(), insets = useSafeAreaInsets(), [puxando, setPuxando] = useState(false), estado = EstadoDaTela();
  useAbaAtual(nome, useIsFocused());
  const puxar = async () => { setPuxando(true); await g.recarregar(); setPuxando(false); };
  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <SemInternet />
    <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      {!estado && <Contador />}
      <Cabecalho titulo={titulo} />
      {rola || estado ? <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 110, gap: 10 }}
        refreshControl={<RefreshControl refreshing={puxando} onRefresh={() => void puxar()} tintColor={c.ac} colors={[c.ac]} />}>{estado ?? children}</ScrollView> : children}
    </View>
  </View>;
}

/** Fim do turno em papel. */
export function FimDoTurno() {
  const g = useGarcom(), f = g.fimDoTurno;
  if (!f) return null;
  return <Folha aberta titulo="Turno encerrado" texto="Bom descanso! Seu ponto foi fechado." onFechar={g.fecharFim} fechar="Ok">
    <Papel chamada="Fim do turno" titulo={dur(f.ponto.minutosTrabalhados)} sub={`${f.ponto.entradaHora}${f.ponto.saidaHora ? ` às ${f.ponto.saidaHora}` : ''}`} carimbo="ENCERRADO"
      linhas={[['Mesas atendidas', String(f.feitos.mesasAtendidas)], ['Tarefas feitas', String(f.feitos.total)], ['Leva o prato em', durCurta(f.feitos.mediaLevarSeg == null ? null : f.feitos.mediaLevarSeg / 60)], ['Pausas', dur(f.ponto.minutosPausa)]]} />
  </Folha>;
}

/** "Internet de volta": o que foi feito sem conexão, na ordem, e o que não foi aceito. */
export function FilaEnviada() {
  const g = useGarcom(), { c } = useCores(), l = g.feitosFila;
  return <Folha aberta={!!l} titulo="Internet de volta" texto="O que você fez sem conexão, na ordem" onFechar={g.fecharFeitosFila} fechar="Ok">
    <Cartao style={{ paddingVertical: 4 }}>{(l ?? []).map(f => <View key={f.acao.chave} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.ln }}>
      <Txt t={12.5} mu>{hora(f.acao.quando)}</Txt><Txt t={13.5} style={{ flex: 1 }}>{f.acao.rotulo}</Txt><Txt t={12.5} peso="x" cor={f.resposta.ok ? c.okInk : c.warnInk} style={{ flexShrink: 1, textAlign: 'right' }}>{f.resposta.ok ? '✓ enviado' : f.resposta.codigo === 'AGUARDANDO_GERENTE' ? 'com o gerente' : f.resposta.mensagem}</Txt>
    </View>)}</Cartao>
    <Txt t={12.5} mu>{(l ?? []).every(f => f.resposta.ok) ? 'Tudo chegou.' : 'O que não foi aceito já tinha sido feito por outra pessoa ou a mesa mudou.'}</Txt>
  </Folha>;
}
