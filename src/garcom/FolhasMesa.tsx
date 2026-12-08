// Resumo da mesa (até o P13 trazer a mesa de verdade) e "Chegou cliente": quantos são → a melhor mesa livre.
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check, CreditCard, Minus, Plus, Repeat, Send, Users } from 'lucide-react-native';
import { LinhaTarefa } from './CartoesTarefa';
import { extensoes } from './extensoes';
import { useGarcom } from './GarcomContext';
import { Botao, Cartao, Folha, FolhaColegas, Linha, Secao, Txt, Vazio } from './pecas';
import { aberta, dur, ehGerente, ehMinha, minhasAreas, naArea, nomeDaArea, passarMesa, plural, primeiro, sugerirMesas } from './regras';
import { COR, NOME_STATUS, useCores } from './tema';
import type { MesaSalao } from './tipos';

/** Mesa aberta vai para a tela do P13; livre, para limpar ou indisponível continua na folha. */
const vaiParaTela = (m: MesaSalao) => !!extensoes.abrirMesa && aberta(m);

export function FolhaMesa() {
  const g = useGarcom(), router = useRouter(), [passando, setPassando] = useState(false), [abrindo, setAbrindo] = useState(false);
  const m = g.retrato?.salao.find(x => x.mesaId === g.mesaAberta) ?? null;
  // P13 assume a mesa inteira quando registrar a tela dela
  useEffect(() => { if (g.mesaAberta && m && vaiParaTela(m)) { const id = g.mesaAberta; g.abrirMesa(null); extensoes.abrirMesa!(id); } }, [g.mesaAberta]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPassando(false); setAbrindo(false); }, [g.mesaAberta]);
  if (!m || vaiParaTela(m)) return null;
  const eu = g.retrato!.resumo.pessoaId, fechar = () => g.abrirMesa(null), ts = g.tarefas.filter(t => t.mesaId === m.mesaId), minha = ehMinha(m, eu) || ehGerente(g.retrato);
  if (abrindo || m.status === 'livre') return <ChegouCliente mesaId={m.mesaId} onFechar={fechar} />;
  if (passando) { const p = passarMesa(m.mesaId, m.numero, m.versao, ''); return <FolhaColegas aberta titulo={p.titulo} texto={p.texto} onFechar={fechar} onEscolher={(id, nome) => { const x = passarMesa(m.mesaId, m.numero, m.versao, id); fechar(); void g.fazer(x.comando, { mensagem: x.feito(nome) }); }} />; }
  const pedida = m.alertas.includes('conta_pedida');
  return <Folha aberta titulo={`Mesa ${m.numero}`} onFechar={fechar} texto={[NOME_STATUS[m.status], m.qtdPessoas ? plural(m.qtdPessoas, 'pessoa', 'pessoas') : null, m.minutos ? dur(m.minutos) : null, nomeDaArea(g.planta, m) || null, m.garcomNome ? primeiro(m.garcomNome) : null].filter(Boolean).join(' · ')}>
    {ts.length > 0 && <><Secao titulo="Agora nesta mesa" n={ts.length} />{ts.map(t => <LinhaTarefa key={t.id} t={t} semMesa />)}</>}
    {!minha && aberta(m) && <Txt mu>Esta mesa é de {primeiro(m.garcomNome) || 'um colega'}.</Txt>}
    {m.motivoBloqueio && <Txt mu>Indisponível: {m.motivoBloqueio}</Txt>}
    {minha && aberta(m) && <Cartao style={{ padding: 0 }}>
      <Linha icone={Plus} cor={COR.ac} titulo="Lançar pedido" texto="Anotar sem papel" onPress={() => { fechar(); router.navigate({ pathname: '/(garcom)/lancar', params: { mesa: m.mesaId } }); }} />
      {extensoes.rodada && <Linha icone={Repeat} cor="#0ea5b7" titulo="Mais uma rodada" texto="Repetir as bebidas" onPress={() => { fechar(); extensoes.rodada!(m); }} />}
      {extensoes.abrirConta ? <Linha icone={CreditCard} cor={COR.warn} titulo="Fechar conta" texto="Dividir e cobrar" onPress={() => { fechar(); extensoes.abrirConta!(m.mesaId); }} />
        : !pedida && <Linha icone={CreditCard} cor={COR.warn} titulo="Pediram a conta" texto="A mesa fica marcada para todos" onPress={() => { fechar(); void g.fazer({ familia: 'sessoes', rota: 'pedir-conta', corpo: { mesaId: m.mesaId, versaoMesa: m.versao } }, { mensagem: `Mesa ${m.numero} pediu a conta` }); }} />}
      <Linha icone={Send} cor="#8b5cf6" titulo="Passar para colega" texto="A mesa inteira, com aviso" ultima onPress={() => setPassando(true)} />
    </Cartao>}
    {!ts.length && !minha && !aberta(m) && !m.motivoBloqueio && <Txt mu>{NOME_STATUS[m.status]}.</Txt>}
  </Folha>;
}

/** Com `mesaId`, abre aquela mesa; sem, sugere a melhor livre para o grupo. */
export function ChegouCliente({ mesaId, onFechar }: { mesaId?: string; onFechar: () => void }) {
  const g = useGarcom(), { c } = useCores(), [n, setN] = useState(2), [escolhida, setEscolhida] = useState<string | null>(null), [indo, setIndo] = useState(false);
  const salao = g.retrato?.salao ?? [], eu = g.retrato?.resumo.pessoaId ?? null, areas = minhasAreas(salao, eu), fixa = mesaId ? salao.find(m => m.mesaId === mesaId) : undefined;
  const lista = fixa ? [fixa] : sugerirMesas(salao, n, areas), m = lista.find(x => x.mesaId === escolhida) ?? lista[0], mudar = (d: number) => { setN(Math.min(14, Math.max(1, n + d))); setEscolhida(null); };
  const sentar = async () => {
    setIndo(true);
    const r = await g.fazer({ familia: 'sessoes', rota: 'abrir-mesa', corpo: { mesaId: m.mesaId, versaoMesa: m.versao, pessoas: n, ...(eu && !ehGerente(g.retrato) ? { garcomId: eu } : {}) } }, { mensagem: `Mesa ${m.numero} aberta`, semDesfazer: true });
    setIndo(false);
    if (r === 'feito') { onFechar(); if (extensoes.abrirMesa) extensoes.abrirMesa(m.mesaId); } else if (r === 'fila') onFechar();
  };
  return <Folha aberta titulo={fixa ? `Abrir a mesa ${fixa.numero}` : 'Chegou cliente sem reserva?'} texto={fixa ? `${fixa.capacidade} lugares` : 'Diga quantos são e eu sugiro a mesa'} onFechar={onFechar}
    rodape={m ? <Botao alto={52} rotulo={fixa ? 'Abrir mesa' : 'Sentar aqui'} icone={Check} carregando={indo} onPress={() => void sentar()} /> : undefined}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22, paddingVertical: 6 }}>
      <Passo icone={Minus} rotulo="Menos uma pessoa" desligado={n <= 1} onPress={() => mudar(-1)} />
      <View style={{ alignItems: 'center', minWidth: 80 }}><Txt t={40} peso="x">{n}</Txt><Txt t={12.5} mu>{n === 1 ? 'pessoa' : 'pessoas'}</Txt></View>
      <Passo icone={Plus} rotulo="Mais uma pessoa" desligado={n >= 14} onPress={() => mudar(1)} />
    </View>
    {!m ? <Vazio titulo={`Sem mesa livre para ${n}`} texto="Tente juntar duas mesas ou avise o gerente." tam={52} /> : fixa ? n > fixa.capacidade && <Txt t={13} cor={c.warnInk}>São mais pessoas do que os {fixa.capacidade} lugares da mesa.</Txt> : <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, backgroundColor: c.okBg, borderWidth: 1.5, borderColor: COR.ok }}>
        <Txt t={34} peso="x" cor={c.okInk}>{m.numero}</Txt><View style={{ flex: 1 }}><Txt t={15} peso="x">Mesa {m.numero}</Txt><Txt t={12.5} mu>{plural(m.capacidade, 'lugar', 'lugares')} · {naArea(m, areas) ? 'sua área' : nomeDaArea(g.planta, m) || 'outra área'}</Txt></View><Users size={20} color={c.okInk} />
      </View>
      {lista.length > 1 && <><Secao titulo="Ou outra mesa" /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{lista.filter(x => x.mesaId !== m.mesaId).slice(0, 4).map(x => <Pressable key={x.mesaId} accessibilityRole="button" accessibilityLabel={`Mesa ${x.numero}, ${x.capacidade} lugares`} onPress={() => setEscolhida(x.mesaId)} style={{ minWidth: 78, minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 1.5, borderColor: naArea(x, areas) ? c.ac : c.ln }}><Txt t={17} peso="x">{x.numero}</Txt><Txt t={11.5} mu>{plural(x.capacidade, 'lugar', 'lugares')}</Txt></Pressable>)}</View></>}
    </>}
  </Folha>;
}
function Passo({ icone: Icone, rotulo, onPress, desligado }: { icone: typeof Plus; rotulo: string; onPress: () => void; desligado: boolean }) {
  const { c } = useCores();
  return <Pressable accessibilityRole="button" accessibilityLabel={rotulo} disabled={desligado} onPress={onPress} style={({ pressed }) => ({ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, opacity: desligado ? .4 : pressed ? .7 : 1 })}><Icone size={26} color={c.ink} /></Pressable>;
}
