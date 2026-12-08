// Salão do garçom: uma linha de controles, a faixa "Para você" e o mapa com o resto da tela. Só leitura, sem consumo nem venda.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Armchair, Bell, Check, ChevronDown, CreditCard, Filter, HandPlatter, Layers, List, LucideIcon, Map as IconeMapa, Search, Users } from 'lucide-react-native';
import { vibrar } from '../../src/garcom/avisos';
import { ChegouCliente } from '../../src/garcom/FolhasMesa';
import { useGarcom } from '../../src/garcom/GarcomContext';
import { iconeDaMesa, MapaSalao } from '../../src/garcom/MapaSalao';
import { Botao, Cartao, Chave, Folha, Linha, Secao, Segmentos, Txt, Vazio } from '../../src/garcom/pecas';
import { aberta, dur, ehGerente, ehMinha, minhasAreas, naArea, nomeDaArea, paraVoce, plural, primeiro } from '../../src/garcom/regras';
import { Tela } from '../../src/garcom/Tela';
import { COR, COR_STATUS, F, NOME_STATUS, useCores } from '../../src/garcom/tema';
import type { MesaSalao, StatusMesa } from '../../src/garcom/tipos';

const ICONE: Record<string, LucideIcon> = { prato: HandPlatter, sino: Bell, conta: CreditCard, cadeira: Armchair };
export default function Salao() { return <Tela nome="salao" titulo="Salão" rola={false}><Conteudo /></Tela>; }

function Conteudo() {
  const g = useGarcom(), { c } = useCores(), r = g.retrato!, eu = r.resumo.pessoaId, gerente = ehGerente(r), areas = useMemo(() => minhasAreas(r.salao, eu), [r.salao, eu]);
  const [pisoId, setPiso] = useState<string | null>(null), [minhas, setMinhas] = useState(!gerente), [setor, setSetor] = useState<string | null>(null), [status, setStatus] = useState<StatusMesa | null>(null), [livres, setLivres] = useState(false);
  const [lista, setLista] = useState(false), [folha, setFolha] = useState<'andar' | 'filtro' | 'busca' | 'chegou' | null>(null), [busca, setBusca] = useState(''), [foco, setFoco] = useState<string | null>(null);
  const pisos = g.planta?.pisos ?? [], piso = pisos.find(p => p.id === pisoId) ?? pisos.find(p => r.salao.some(m => m.pisoId === p.id && m.garcomId === eu)) ?? pisos[0];
  const noPiso = r.salao.filter(m => !piso || m.pisoId === piso.id), setores = (piso?.setores ?? []).filter(s => s.nome && noPiso.some(m => m.setorId === s.id));
  const acesa = (m: MesaSalao) => (livres ? m.status === 'livre' && naArea(m, areas) : (!minhas || ehMinha(m, eu)) && (!setor || m.setorId === setor) && (!status || m.status === status));
  const pilulas = paraVoce(g.tarefas, r.salao, areas), abrir = (m: MesaSalao) => { vibrar(); g.abrirMesa(m.mesaId); };
  const acenderLivres = () => {
    if (livres) { setLivres(false); return; }
    const alvo = r.salao.find(m => m.status === 'livre' && naArea(m, areas) && m.pisoId === piso?.id) ?? r.salao.find(m => m.status === 'livre' && naArea(m, areas));
    if (alvo) setPiso(alvo.pisoId); setLivres(true);
  };
  const filtrou = (minhas ? 0 : gerente ? 0 : 1) + (status ? 1 : 0);
  const achadas = busca.trim() ? r.salao.filter(m => m.numero.toLowerCase().includes(busca.trim().toLowerCase()) || (m.garcomNome ?? '').toLowerCase().includes(busca.trim().toLowerCase())).slice(0, 12) : [];
  const ctrl = (rotulo: string, I: LucideIcon, fn: () => void, seta = true, on = false) => <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={fn} style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 12, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: on ? c.acBg : c.sf, borderWidth: 1, borderColor: on ? c.ac : c.ln }}><I size={16} color={on ? c.acInk : c.ink} />{seta && <><Txt peso="x" cor={on ? c.acInk : c.ink} numberOfLines={1}>{rotulo}</Txt><ChevronDown size={14} color={c.mu} /></>}</Pressable>;

  return <View style={{ flex: 1 }}>
    <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 8 }}>
      {pisos.length > 1 && ctrl(piso?.nome ?? 'Andar', Layers, () => setFolha('andar'))}<View style={{ flex: 1 }} />
      {ctrl('Buscar mesa', Search, () => { setBusca(''); setFolha('busca'); }, false)}{ctrl(filtrou ? `Filtro · ${filtrou}` : 'Filtro', Filter, () => setFolha('filtro'), true, filtrou > 0)}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 14, paddingBottom: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
        {pilulas.map(p => { const I = ICONE[p.icone], on = p.k === 'livres' && livres, [f, t] = p.tom === 'ok' ? [c.okBg, c.okInk] : p.tom === 'ruim' ? [c.badBg, c.badInk] : p.tom === 'aviso' ? [c.warnBg, c.warnInk] : [c.infoBg, c.infoInk];
          return <Pressable key={p.k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { vibrar(); if (p.k === 'livres') acenderLivres(); else if (p.mesaId) g.abrirMesa(p.mesaId); }} style={{ minHeight: 44, paddingHorizontal: 13, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: f, borderWidth: 1.5, borderColor: on ? t : 'transparent' }}><I size={15} color={t} /><Txt peso="x" cor={t}>{p.texto}</Txt></Pressable>; })}
        {!pilulas.length && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}><Check size={15} color={c.okInk} /><Txt mu>Nada esperando você</Txt></View>}
        {setores.length > 1 && setores.map(s => <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: setor === s.id }} onPress={() => { vibrar(); setLivres(false); const on = setor === s.id; setSetor(on ? null : s.id); setMinhas(on ? !gerente : false); }} style={{ minHeight: 44, paddingHorizontal: 13, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: c.sf, borderWidth: 1.5, borderColor: setor === s.id ? s.cor : c.ln }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.cor }} /><Txt peso="x">{s.nome}</Txt></Pressable>)}
      </ScrollView>
      <Botao alto={44} rotulo="Chegou cliente" icone={Users} rotuloLeitor="Chegou cliente sem reserva?" onPress={() => { vibrar(); setFolha('chegou'); }} style={{ paddingHorizontal: 12 }} />
    </View>
    {!piso ? <Vazio titulo={r.salao.length ? 'Sem planta publicada' : 'O salão ainda não foi montado'} texto="O gerente desenha e publica a planta no painel. Enquanto isso, veja a lista." /> : null}
    {lista || !piso ? <Lista mesas={noPiso.filter(acesa)} onMesa={abrir} /> : <MapaSalao piso={piso} desenhos={g.planta!.mesas.filter(m => m.pisoId === piso.id)} mesas={noPiso} acesa={acesa} foco={foco} onMesa={abrir} onSegurar={m => { vibrar([14, 40, 14]); g.abrirMesa(m.mesaId); }} />}

    <Folha aberta={folha === 'andar'} titulo="Qual andar?" onFechar={() => setFolha(null)}>
      <Cartao style={{ padding: 0 }}>{pisos.map((p, i) => <Linha key={p.id} icone={Layers} cor={COR.ac} titulo={p.nome} texto={plural(r.salao.filter(m => m.pisoId === p.id).length, 'mesa', 'mesas')} ultima={i === pisos.length - 1} direita={p.id === piso?.id ? <Check size={18} color={c.okInk} /> : null} onPress={() => { setPiso(p.id); setSetor(null); setFoco(null); setLivres(false); setFolha(null); }} />)}</Cartao>
    </Folha>
    <Folha aberta={folha === 'filtro'} titulo="Filtro" onFechar={() => setFolha(null)} fechar="Ver o salão">
      <Segmentos valor={lista ? 'lista' : 'mapa'} onChange={v => setLista(v === 'lista')} opcoes={[{ valor: 'mapa', rotulo: 'Mapa', icone: IconeMapa }, { valor: 'lista', rotulo: 'Lista', icone: List }]} />
      <Cartao style={{ padding: 0 }}><Linha icone={Users} cor={COR.info} titulo="Só as minhas" texto="As outras ficam apagadas" ultima direita={<Chave rotulo="Só as minhas" valor={minhas} onChange={v => { setMinhas(v); setLivres(false); if (v) setSetor(null); }} />} /></Cartao>
      <Secao titulo="Situação" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(Object.keys(NOME_STATUS) as StatusMesa[]).map(s => { const n = noPiso.filter(m => m.status === s).length; return n ? <Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: status === s }} onPress={() => { setLivres(false); setStatus(status === s ? null : s); if (status !== s && (s === 'livre' || s === 'reservada' || s === 'indisponivel')) setMinhas(false); }} style={{ minHeight: 44, paddingHorizontal: 13, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: c.sf, borderWidth: 1.5, borderColor: status === s ? COR_STATUS[s] : c.ln }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COR_STATUS[s] }} /><Txt peso="x">{NOME_STATUS[s]}</Txt><Txt mu>{n}</Txt></Pressable> : null; })}</View>
    </Folha>
    <Folha aberta={folha === 'busca'} titulo="Buscar mesa" texto="Pelo número ou por quem atende" onFechar={() => setFolha(null)}>
      <TextInput autoFocus accessibilityLabel="Buscar mesa" value={busca} onChangeText={setBusca} placeholder="Ex.: 12 ou Ana" placeholderTextColor={c.mu} style={{ minHeight: 48, borderRadius: 14, paddingHorizontal: 14, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, color: c.ink, fontFamily: F.n, fontSize: 16 }} />
      {!!busca.trim() && !achadas.length && <Txt mu>Nenhuma mesa com “{busca.trim()}”.</Txt>}
      {achadas.map(m => <LinhaMesa key={m.mesaId} m={m} onPress={() => { setFolha(null); setPiso(m.pisoId); setLista(false); setFoco(m.mesaId); if (minhas && !ehMinha(m, eu)) setMinhas(false); setSetor(null); setStatus(null); setLivres(false); }} />)}
    </Folha>
    {folha === 'chegou' && <ChegouCliente onFechar={() => setFolha(null)} />}
  </View>;
}

function Lista({ mesas, onMesa }: { mesas: MesaSalao[]; onMesa: (m: MesaSalao) => void }) {
  return <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 110, gap: 8 }}>{!mesas.length && <Vazio titulo="Nenhuma mesa aqui" texto="Mude o filtro para ver as outras." tam={52} />}{mesas.map(m => <LinhaMesa key={m.mesaId} m={m} onPress={() => onMesa(m)} />)}</ScrollView>;
}
function LinhaMesa({ m, onPress }: { m: MesaSalao; onPress: () => void }) {
  const g = useGarcom(), { c } = useCores(), ic = iconeDaMesa(m);
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 12, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, borderLeftWidth: 3, borderLeftColor: COR_STATUS[m.status], opacity: pressed ? .7 : 1 })}>
    <Txt t={20} peso="x" style={{ minWidth: 34 }}>{m.numero}</Txt>
    <View style={{ flex: 1 }}><Txt peso="x">{NOME_STATUS[m.status]}</Txt><Txt t={12} mu>{[nomeDaArea(g.planta, m), aberta(m) ? plural(m.qtdPessoas, 'pessoa', 'pessoas') : plural(m.capacidade, 'lugar', 'lugares'), m.minutos ? dur(m.minutos) : '', primeiro(m.garcomNome)].filter(Boolean).join(' · ')}</Txt></View>
    {ic && React.createElement(ic[0], { size: 18, color: ic[1] })}
  </Pressable>;
}
