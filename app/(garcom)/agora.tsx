// Agora: a próxima coisa, o que dá para aproveitar no caminho, o resto da fila, as mesas e o que já foi feito.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Check, ChevronDown, Clock, CreditCard, Filter, Hand, HandPlatter, LayoutGrid, List, LucideIcon, Pause, Play, Bell, Smartphone, Users, Armchair } from 'lucide-react-native';
import { AproveiteOCaminho, LinhaTarefa, ProximaCoisa } from '../../src/garcom/CartoesTarefa';
import { AvisosDesligados } from '../../src/garcom/Entrada';
import { ADIAR_MIN, useGarcom } from '../../src/garcom/GarcomContext';
import { vibrar } from '../../src/garcom/avisos';
import { Botao, Cartao, FolhaMotivo, Secao, Segmentos, Tempo, Txt, Vazio } from '../../src/garcom/pecas';
import { aproveite, dur, durCurta, minhasAreas, minhasMesas, naArea, nomeDaArea, Necessidade, plural, precisa, primeiro, Tarefa } from '../../src/garcom/regras';
import { hora, Tela } from '../../src/garcom/Tela';
import { COR, COR_STATUS, useCores } from '../../src/garcom/tema';
import type { MesaSalao } from '../../src/garcom/tipos';

const GRUPO = { levar: 'levar', chamado: 'chamados', conta: 'conta', aprovar: 'aprovar', outras: 'outras' } as const;

export default function Agora() { return <Tela nome="agora" titulo="Agora"><Conteudo /></Tela>; }

function Conteudo() {
  const g = useGarcom(), { c } = useCores(), [ver, setVer] = useState<'tipo' | 'mesa'>('tipo'), [verAdiadas, setVerAdiadas] = useState(false);
  const r = g.retrato!, ts = g.filtro ? g.tarefas.filter(t => t.grupo === g.filtro) : g.tarefas, ativas = ts.filter(t => !t.adiadaAte), adiadas = ts.filter(t => t.adiadaAte);
  const mesaDe = new Map(r.salao.map(m => [m.mesaId, m])), caminho = aproveite(ativas, id => { const m = mesaDe.get(id); return m ? nomeDaArea(g.planta, m) : ''; });
  return <>
    <LinhaTurno />
    {g.avisosLigados === 'pedir' && <AvisosDesligados />}
    <Segmentos valor={ver} onChange={setVer} opcoes={[{ valor: 'tipo', rotulo: 'Por tipo', icone: List }, { valor: 'mesa', rotulo: 'Por mesa', icone: LayoutGrid }]} />
    {g.filtro && <Pressable accessibilityRole="button" onPress={() => g.filtrar(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: c.acBg }}><Filter size={14} color={c.acInk} /><Txt cor={c.acInk} style={{ flex: 1 }}>Só {GRUPO[g.filtro]} · {ts.length}</Txt><Txt peso="x" cor={c.acInk}>Mostrar tudo</Txt></Pressable>}
    {!ts.length ? <Vazio titulo={g.filtro ? `Nada de ${GRUPO[g.filtro]} agora` : 'Tudo em dia ✓'} texto={g.filtro ? 'Toque no contador de novo para ver tudo.' : 'Aproveite para passar nas mesas.'} />
      : ver === 'mesa' ? <PorMesa ts={[...ativas, ...adiadas]} />
        : <>
          {ativas[0] && <ProximaCoisa key={ativas[0].id} t={ativas[0]} />}
          {caminho && <AproveiteOCaminho {...caminho} />}
          {ativas.length > 1 && <><Secao titulo="Depois" n={ativas.length - 1} />{ativas.slice(1).map(t => <LinhaTarefa key={t.id} t={t} />)}</>}
          {adiadas.length > 0 && <>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: verAdiadas }} onPress={() => setVerAdiadas(!verAdiadas)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 6 }}><Clock size={16} color={c.mu} /><Txt peso="x" mu style={{ flex: 1 }}>Adiadas · {adiadas.length}</Txt><ChevronDown size={16} color={c.mu} style={{ transform: [{ rotate: verAdiadas ? '180deg' : '0deg' }] }} /></Pressable>
            {verAdiadas && adiadas.map(t => <LinhaTarefa key={t.id} t={t} />)}
          </>}
          {ativas.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}><Hand size={14} color={c.mu} /><Txt t={12} mu style={{ flex: 1 }}>Deslize → para resolver, ← para adiar {ADIAR_MIN} min. Dá para desfazer.</Txt></View>}
        </>}
    <Mesas semGrade={ver === 'mesa'} />
    <FeitoHoje />
  </>;
}

/** Gabi · Varanda · 2h10 de turno · atendendo. Tocar pausa; em pausa, tocar volta. */
function LinhaTurno() {
  const g = useGarcom(), { c } = useCores(), [pausar, setPausar] = useState(false), [indo, setIndo] = useState(false);
  const r = g.retrato!, p = r.ponto?.aberto, pausa = p?.estado === 'pausa', areas = minhasAreas(r.salao, r.resumo.pessoaId);
  if (!p) return null;
  const minha = r.salao.find(m => naArea(m, areas)), area = minha ? nomeDaArea(g.planta, minha) : '', min = Math.max(0, (g.agora - Date.parse(p.entrada)) / 60000);
  const ir = async (acao: 'pausar' | 'voltar', motivo?: string | null) => { setIndo(true); vibrar(); const x = await g.bater(acao, motivo ? { motivo } : {}); setIndo(false); if (!x.ok) g.avisar(x.erro, 'ruim'); };
  return <>
    <Pressable accessibilityRole="button" disabled={indo} accessibilityLabel={pausa ? 'Você está em pausa. Tocar para voltar a atender' : 'Tocar para pausar o atendimento'} onPress={() => (pausa ? void ir('voltar') : setPausar(true))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, opacity: indo ? .6 : pressed ? .8 : 1 })}>
      <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: pausa ? c.warnBg : c.okBg, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: pausa ? COR.warn : COR.ok }} /></View>
      <Txt numberOfLines={1} style={{ flex: 1 }}><Txt peso="x">{primeiro(r.resumo.nome)}</Txt>{area ? ` · ${area}` : ''} · {dur(min)} de turno · {pausa ? 'em pausa' : 'atendendo'}</Txt>
      {pausa ? <Play size={18} color={c.mu} /> : <Pause size={18} color={c.mu} />}
    </Pressable>
    {pausa && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 14, backgroundColor: c.warnBg }}><Pause size={16} color={c.warnInk} /><Txt t={12.5} cor={c.warnInk} style={{ flex: 1 }}>Em pausa: só chegam os avisos urgentes que são seus.</Txt></View>}
    <FolhaPausa aberta={pausar} onFechar={() => setPausar(false)} onPausar={m => { setPausar(false); void ir('pausar', m); }} />
  </>;
}
export function FolhaPausa({ aberta, onFechar, onPausar }: { aberta: boolean; onFechar: () => void; onPausar: (motivo: string | null) => void }) {
  const n = useGarcom().contagem.total, fim = 'A equipe e a gerência veem que você está em pausa.';
  return <FolhaMotivo aberta={aberta} titulo="Fazer uma pausa?" texto={n ? `Você tem ${plural(n, 'tarefa', 'tarefas')}. ${fim}` : fim} sugestoes={['Almoço', 'Banheiro', 'Ajudando na cozinha']} ok="Pausar" onFechar={onFechar} onOk={onPausar} />;
}

function PorMesa({ ts }: { ts: Tarefa[] }) {
  const g = useGarcom(), { c } = useCores(), por = new Map<string, Tarefa[]>();
  for (const t of ts) por.set(t.mesaId, [...(por.get(t.mesaId) ?? []), t]);
  return <>{Array.from(por).sort((a, b) => b[1][0].nota - a[1][0].nota).map(([id, l]) => {
    const m = g.retrato!.salao.find(x => x.mesaId === id)!, pior = l.reduce((a, b) => (a.min > b.min ? a : b)), area = nomeDaArea(g.planta, m);
    return <Cartao key={id} style={{ gap: 8, ...(l[0].urg >= 3 ? { borderWidth: 1.5, borderColor: COR.bad } : {}) }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir mesa ${m.numero}`} onPress={() => g.abrirMesa(id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
        <View style={{ minWidth: 44, height: 44, paddingHorizontal: 6, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: c.hover }}><Txt t={20} peso="x">{m.numero}</Txt></View>
        <View style={{ flex: 1 }}><Txt t={15} peso="x">Mesa {m.numero}</Txt><Txt t={12} mu>{[area, m.qtdPessoas ? plural(m.qtdPessoas, 'pessoa', 'pessoas') : ''].filter(Boolean).join(' · ')}</Txt></View><Tempo min={pior.min} cor={pior.cor} />
      </Pressable>
      {l.map(t => <LinhaTarefa key={t.id} t={t} semMesa />)}
    </Cartao>;
  })}</>;
}

const NEC: Record<Necessidade['k'], [LucideIcon, string]> = { chamado: [Bell, COR.bad], entregar: [HandPlatter, COR.ok], conta: [CreditCard, COR.warn], aprovar: [Smartphone, COR.ac], outro: [Clock, COR.warn], ok: [Check, COR.ok] };

/** Minhas mesas em grade de 2 (sem consumo: quem mostra dinheiro é a conta) e as livres na área dele. */
function Mesas({ semGrade }: { semGrade: boolean }) {
  const g = useGarcom(), { c } = useCores(), r = g.retrato!, eu = r.resumo.pessoaId, areas = minhasAreas(r.salao, eu);
  const minhas = minhasMesas(r.salao, eu), livres = r.salao.filter(m => m.status === 'livre' && naArea(m, areas));
  const urg = (m: MesaSalao) => g.tarefas.filter(t => t.mesaId === m.mesaId).reduce((x, t) => Math.max(x, t.urg + 1), 0);
  const ordem = [...minhas].sort((a, b) => urg(b) - urg(a) || a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }));
  const emDia = minhas.filter(m => precisa(m.mesaId, g.tarefas).k === 'ok');
  return <>
    <Secao titulo="Minhas mesas" n={minhas.length} />
    {!minhas.length ? <Vazio titulo="Nenhuma mesa com você" texto="Abra uma mesa livre no Salão." tam={44} />
      : semGrade ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Txt mu>{emDia.length ? 'Sem pendência:' : 'Todas pedem algo.'}</Txt>{emDia.map(m => <Pressable key={m.mesaId} accessibilityRole="button" accessibilityLabel={`Abrir mesa ${m.numero}`} onPress={() => g.abrirMesa(m.mesaId)} style={{ minHeight: 44, minWidth: 52, paddingHorizontal: 10, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln }}><Txt t={15} peso="x">{m.numero}</Txt><Check size={12} color={c.okInk} /></Pressable>)}</View>
        : <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{ordem.map(m => <CartaoMesa key={m.mesaId} m={m} />)}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 }}><Hand size={14} color={c.mu} /><Txt t={12} mu>Toque para abrir a mesa</Txt></View></>}
    {livres.length > 0 && <><Secao titulo="Livres na sua área" n={livres.length} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{livres.slice(0, 4).map(m => <View key={m.mesaId} style={{ width: '48%', minHeight: 112, padding: 12, gap: 4, borderRadius: 18, borderWidth: 1.5, borderColor: c.ln }}>
      <Txt t={28} peso="x" mu>{m.numero}</Txt><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Armchair size={13} color={c.mu} /><Txt t={12} mu>{plural(m.capacidade, 'lugar', 'lugares')}</Txt></View><Botao alto={44} tipo="sec" rotulo="Abrir mesa" rotuloLeitor={`Abrir a mesa ${m.numero}`} onPress={() => g.abrirMesa(m.mesaId)} />
    </View>)}</View></>}
  </>;
}

function CartaoMesa({ m }: { m: MesaSalao }) {
  const g = useGarcom(), { c } = useCores(), p = precisa(m.mesaId, g.tarefas), [Icone, cor] = NEC[p.k];
  const faixa = p.k === 'chamado' ? COR.bad : COR_STATUS[m.status];
  return <Pressable accessibilityRole="button" accessibilityLabel={`Mesa ${m.numero}, ${plural(m.qtdPessoas, 'pessoa', 'pessoas')}, ${p.texto}`} onPress={() => g.abrirMesa(m.mesaId)} onLongPress={() => { vibrar([14, 40, 14]); g.abrirMesa(m.mesaId); }}
    style={({ pressed }) => ({ width: '48%', minHeight: 112, padding: 12, gap: 4, borderRadius: 18, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, borderTopWidth: 3, borderTopColor: faixa, transform: [{ scale: pressed ? .97 : 1 }] })}>
    <Txt t={30} peso="x" style={{ lineHeight: 34 }}>{m.numero}</Txt>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Users size={13} color={c.mu} /><Txt t={12} mu>{plural(m.qtdPessoas, 'pessoa', 'pessoas')}</Txt></View>
    {m.minutos > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Clock size={13} color={c.mu} /><Txt t={12} mu>{dur(m.minutos)}</Txt></View>}
    <View style={{ position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: cor + '24' }}><Icone size={18} color={cor} />
      {p.n > 1 && <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: c.ac, alignItems: 'center', justifyContent: 'center' }}><Txt t={10} peso="x" cor={c.onAc}>{p.n}</Txt></View>}</View>
  </Pressable>;
}

function FeitoHoje() {
  const g = useGarcom(), { c } = useCores(), [aberto, setAberto] = useState(false), f = g.retrato!.resumo.feitos;
  return <Cartao style={{ padding: 0, marginTop: 4 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} onPress={() => setAberto(!aberto)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 12 }}>
      <Check size={16} color={COR.ok} /><Txt style={{ flex: 1 }}><Txt peso="x">{f.total} {f.total === 1 ? 'feita' : 'feitas'} hoje</Txt> · tempo médio para levar {durCurta(f.mediaLevarSeg == null ? null : f.mediaLevarSeg / 60)}</Txt><ChevronDown size={16} color={c.mu} style={{ transform: [{ rotate: aberto ? '180deg' : '0deg' }] }} />
    </Pressable>
    {aberto && <View style={{ paddingHorizontal: 12, paddingBottom: 10 }}>{!f.ultimos.length ? <Txt t={12.5} mu>Quando você resolver uma tarefa, ela aparece aqui.</Txt> : f.ultimos.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.ln }}><Txt t={12.5} mu>{hora(x.quando)}</Txt><Txt t={12.5} style={{ flex: 1 }} numberOfLines={1}>{x.texto}</Txt></View>)}</View>}
  </Cartao>;
}
