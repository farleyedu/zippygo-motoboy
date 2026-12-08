// A mesa do garçom: o que é para agora, os itens por situação, arrastar para a pessoa ou outra mesa, e "Atender" com tudo que dá para fazer nela.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeftRight, Bell, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ClipboardPlus, CreditCard, Gift, HandPlatter, Layers, Lock, LucideIcon, Pencil, Plus, Repeat, RotateCcw, Split, TriangleAlert, UserPlus, UtensilsCrossed, WifiOff, Zap } from 'lucide-react-native';
import { Skel, SkeletonLines } from '../../ui/Skeleton';
import { vibrar } from '../avisos';
import { LinhaTarefa } from '../CartoesTarefa';
import { Deslizar } from '../Deslizar';
import { extensoes } from '../extensoes';
import { useAbaAtual, useGarcom } from '../GarcomContext';
import { alergiaDe, contaDaMesa, contaDaPessoa, MESA, ultimaRodada } from '../lancar/carrinho';
import { Avatar, Botao, Cartao, Folha, FolhaColegas, Foto, Pilula, Secao, Txt, Vazio } from '../pecas';
import { aberta, dur, ehGerente, ehMinha, haQuanto, nomeDaArea, passarMesa, plural, primeiro } from '../regras';
import { EstadoDaTela, SemInternet } from '../Tela';
import { COR, COR_STATUS, NOME_STATUS, useCores } from '../tema';
import type { Comando, MesaSalao } from '../tipos';
import { Alca, AreaDeArrasto, useArrasto } from './Arrastar';
import { useDados } from './Dados';
import { Cadeado, FolhaAlergia, FolhaAnotar, FolhaDeQuem, FolhaDividir, FolhaMotivoMesa, FolhaMudar, FolhaOutraMesa, FolhaParte, FolhaPessoa, FolhaQualItem, MenuDoItem, PedidoDeMotivo } from './Folhas';
import { AcaoItem, donoDe, itensDe, itensNaFila, menuDoItem, modoDe, mostraEntreguei, MOTIVOS, OpcaoMenu, pedeMotivo, pedidosNaFila, podeEntregar, podePegar, porSituacao, rotuloEstado, vizinha } from './regras';
import { irParaLancar, irParaMesa } from './registrar';
import type { ItemMesa, MesaDetalhe } from './tipos';

const OUTRA = 'outra';
type Qual = { f: 'menu' | 'de' | 'dividir' | 'outra' | 'mudar'; i: ItemMesa } | { f: 'atender' | 'parte' | 'voltou' | 'anotar' | 'passar' | 'pessoa' | 'alergia' | 'juntar' | 'cortesia' } | null;

export function TelaMesa({ mesaId, focada }: { mesaId: string; focada: boolean }) {
  const g = useGarcom(), d = useDados(), { c, dark } = useCores(), insets = useSafeAreaInsets(), router = useRouter(), estado = EstadoDaTela();
  const r = g.retrato, m = r?.salao.find(x => x.mesaId === mesaId) ?? null, mesa = d.mesa(mesaId), erro = d.erroMesa(mesaId), { lerMesa } = d;
  const [alvo, setAlvo] = useState<string>(MESA), [qual, setQual] = useState<Qual>(null), [motivo, setMotivo] = useState<PedidoDeMotivo | null>(null), [ocupados, setOcupados] = useState<ReadonlySet<string>>(new Set()), [puxando, setPuxando] = useState(false), [arrastando, setArrastando] = useState(false);
  useAbaAtual('mesa', focada);
  useEffect(() => { if (focada) void lerMesa(mesaId); }, [mesaId, focada, lerMesa, r?.lidoEm]);
  const eu = r?.resumo.pessoaId ?? null, gestor = ehGerente(r), aut = d.cardapio?.autonomia ?? null, minhas = useMemo(() => (r?.salao ?? []).filter(x => aberta(x) && !x.juntaCom && ehMinha(x, eu)).map(x => x.mesaId), [r, eu]);
  const voltar = () => { if (router.canGoBack()) router.back(); else router.replace('/(garcom)/salao'); }, fechar = () => setQual(null);
  const naFila = useMemo(() => itensNaFila(g.fila), [g.fila]), esperando = useMemo(() => pedidosNaFila(g.fila, mesaId), [g.fila, mesaId]);

  if (estado || !m) return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}><SemInternet /><View style={{ padding: 14 }}>{estado ?? <Vazio titulo="Mesa não encontrada" texto="Ela pode ter sido fechada ou mudou no salão." acao={voltar} rotulo="Voltar" />}</View></View>;

  const pegarMotivo = (titulo: string, sugestoes: string[], gerente: boolean, texto?: string) => new Promise<string | null>(res => setMotivo({ titulo, sugestoes, gerente, texto, res }));
  /** Autonomia: sozinho faz (com desfazer) · com motivo pergunta · do gerente manda o pedido e o garçom segue. */
  const agir = async (o: { comando: Comando; rotulo: string; acao?: AcaoItem; item?: ItemMesa; itens?: string[]; motivos?: string[]; titulo?: string; semDesfazer?: boolean }) => {
    const modo = o.acao ? modoDe(aut, gestor, o.acao, o.item) : 'sozinho', ids = o.itens ?? (o.item ? [o.item.id] : []);
    let corpo = o.comando.corpo;
    if (o.acao && pedeMotivo(modo, o.acao)) {
      const x = await pegarMotivo(o.titulo ?? o.rotulo, o.motivos ?? MOTIVOS.outro, modo === 'gerente');
      if (!x) return;
      corpo = { ...corpo, motivo: x };
    }
    const comando = { ...o.comando, corpo };
    setOcupados(s => new Set([...s, ...ids]));
    if (modo === 'gerente') {
      const x = await g.enviar(comando, { rotulo: `Pedir ao gerente: ${o.rotulo}` });
      if (x.r === 'gerente') g.avisar('Pedido enviado ao gerente · você será avisado', 'ok', undefined, 4200);
      else if (x.r === 'fila') g.avisar('Sem conexão. O pedido ao gerente vai quando a internet voltar.', 'aviso');
      else if (x.r === 'feito') g.avisar(o.rotulo);
      else if (x.codigo === 'EXIGE_MOTIVO') await comMotivo(comando, o);
      else g.avisar(x.mensagem, 'ruim', undefined, 4200);
    } else await g.fazer(comando, { mensagem: o.rotulo, semDesfazer: o.semDesfazer });
    await lerMesa(mesaId);
    setOcupados(s => { const n = new Set(s); ids.forEach(i => n.delete(i)); return n; });
  };
  /** A casa mudou a regra agora mesmo: o servidor pediu motivo. */
  const comMotivo = async (comando: Comando, o: { rotulo: string; motivos?: string[]; titulo?: string }) => {
    const x = await pegarMotivo(o.titulo ?? o.rotulo, o.motivos ?? MOTIVOS.outro, false);
    if (x) await g.fazer({ ...comando, corpo: { ...comando.corpo, motivo: x } }, { mensagem: o.rotulo });
  };
  const ped = (rota: string, corpo: Record<string, unknown>): Comando => ({ familia: 'pedidos', rota, corpo }), ses = (rota: string, corpo: Record<string, unknown>): Comando => ({ familia: 'sessoes', rota, corpo });

  const entregar = (l: ItemMesa[], rotulo: string) => void agir({ comando: ped('entregar', { itemIds: l.map(i => i.id) }), itens: l.map(i => i.id), rotulo });
  const paraConta = (i: ItemMesa, ids: string[], rotulo: string, acao: AcaoItem) => {
    if (ids.length === i.comandaIds.length && ids.every(x => i.comandaIds.includes(x))) { g.avisar(`${i.nome} já é de ${rotulo}`, 'info'); return; }
    void agir({ comando: ped('mover-item', { itemId: i.id, comandaIds: ids }), item: i, acao, rotulo: ids.length > 1 ? `${i.nome} dividido em ${ids.length}` : `${i.nome} agora é de ${rotulo}` });
  };
  const soltarEm = (i: ItemMesa, id: string) => {
    if (id === OUTRA) { setQual({ f: 'outra', i }); return; }
    if (!mesa) return;
    const conta = id === MESA ? contaDaMesa(mesa) : contaDaPessoa(mesa, id);
    if (!conta) { g.avisar('Essa pessoa ainda não tem conta própria. O gerente separa na conta.', 'aviso'); return; }
    paraConta(i, [conta], id === MESA ? 'mesa toda' : primeiro(mesa.pessoas.find(p => p.id === id)?.nome) || 'cliente', id === MESA ? 'itemMesa' : 'itemPessoa');
  };
  const voltou = (i: ItemMesa) => void agir({ comando: ped('prato-voltou', { itemId: i.id }), item: i, acao: 'pratoVoltou', rotulo: `${i.nome} voltou para a cozinha`, titulo: 'Por que voltou?', motivos: MOTIVOS.voltou });
  const cortesia = (i: ItemMesa) => void agir({ comando: ped('cortesia', { itemId: i.id, versaoMesa: m.versao }), item: i, acao: 'cortesia', rotulo: `Cortesia: ${i.nome}`, titulo: `Cortesia: ${i.qtd}× ${i.nome}`, motivos: MOTIVOS.cortesia });
  const escolherDoMenu = (i: ItemMesa, o: OpcaoMenu) => {
    switch (o.k) {
      case 'de': setQual({ f: 'de', i }); return;
      case 'dividir': setQual({ f: 'dividir', i }); return;
      case 'outra': setQual({ f: 'outra', i }); return;
      case 'editar': setQual({ f: 'mudar', i }); return;
    }
    fechar();
    if (o.k === 'pegar') void agir({ comando: ped('pegar-prato', { itemIds: [i.id] }), item: i, rotulo: `A caminho da mesa ${m.numero}`, semDesfazer: true });
    if (o.k === 'retirado') void agir({ comando: ped('marcar-retirado', { itemId: i.id }), item: i, rotulo: `O cliente buscou ${i.nome}` });
    if (o.k === 'soltar') void agir({ comando: ped('soltar-etapa', { pedidoId: i.pedidoId }), item: i, acao: 'soltarPrincipal', rotulo: 'Principal liberado para a cozinha' });
    if (o.k === 'voltou') voltou(i);
    if (o.k === 'cortesia') cortesia(i);
    if (o.k === 'cancelar') void agir({ comando: ped('cancelar-item', { itemId: i.id }), item: i, acao: 'cancelar', rotulo: `${i.nome} cancelado`, titulo: `Cancelar ${i.nome}`, motivos: MOTIVOS.cancelar });
  };

  const visiveis = mesa ? itensDe(mesa, alvo).filter(i => !ocupados.has(i.id)) : [], grupos = porSituacao(visiveis), prontos = (mesa?.itens ?? []).filter(i => i.estado === 'pronto' && !ocupados.has(i.id) && !naFila.has(i.id));
  const tarefas = g.tarefas.filter(t => t.mesaId === mesaId && t.tipo !== 'entregar'), minha = ehMinha(m, eu) || gestor, pessoa = mesa?.pessoas.find(p => p.id === alvo) ?? null, alergia = alergiaDe(mesa, alvo);
  const entregarTudo = () => entregar(prontos, `Levou tudo (${prontos.length}) · mesa ${m.numero}`), rodada = ultimaRodada(mesa, d.cardapio).length > 0;
  const seta = (passo: 1 | -1) => { const id = vizinha(minhas, mesaId, passo); if (id) { vibrar(); irParaMesa(id); } };

  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <SemInternet />
    <AreaDeArrasto onArrastando={setArrastando}><View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, minHeight: 54 }}>
        <Botao alto={44} tipo="sec" icone={ChevronLeft} rotulo="Voltar" onPress={voltar} style={{ paddingHorizontal: 10 }} />
        {minhas.length > 1 && minhas.includes(mesaId) && <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 14, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Mesa anterior" onPress={() => seta(-1)} style={{ width: 46, height: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={20} color={c.ink} /></Pressable>
          <Txt t={14.5} peso="x" cor={c.acInk}>Mesa {m.numero}</Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="Próxima mesa" onPress={() => seta(1)} style={{ width: 46, height: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronRight size={20} color={c.ink} /></Pressable>
        </View>}
      </View>
      {aberta(m) && <BarraDePessoas mesa={mesa} alvo={alvo} onAlvo={setAlvo} onMais={() => setQual({ f: 'pessoa' })} />}
      <ScrollView scrollEnabled={!arrastando} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 24, paddingTop: 4, gap: 10 }} refreshControl={<RefreshControl refreshing={puxando} onRefresh={() => { setPuxando(true); void Promise.all([g.recarregar(), lerMesa(mesaId)]).finally(() => setPuxando(false)); }} tintColor={c.ac} colors={[c.ac]} />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 15, backgroundColor: COR_STATUS[m.status], alignItems: 'center', justifyContent: 'center' }}><Txt t={22} peso="x" cor="#fff">{m.numero}</Txt></View>
          <View style={{ flex: 1, minWidth: 0 }}><Txt t={20} peso="x" accessibilityRole="header">Mesa {m.numero}</Txt><Txt t={13} mu>{[`${m.qtdPessoas} de ${plural(m.capacidade, 'lugar', 'lugares')}`, m.minutos ? `há ${dur(m.minutos)}` : null, nomeDaArea(g.planta, m)].filter(Boolean).join(' · ')}</Txt></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: COR_STATUS[m.status] + '22' }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: COR_STATUS[m.status] }} /><Txt t={12} peso="x">{NOME_STATUS[m.status]}</Txt></View>
        </View>
        {(mesa?.mesas.length ?? 0) > 1 && <Txt t={13} mu>Junta com {mesa!.mesas.filter(x => x.mesaId !== mesaId).map(x => x.numero).join(', ')}</Txt>}
        {aberta(m) && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 40 }}>
          <Avatar nome={m.garcomNome ?? '?'} tam={30} /><Txt t={14} style={{ flex: 1 }}>Garçom: <Txt t={14} peso="x">{m.garcomId === eu ? `${primeiro(r!.resumo.nome)} (você)` : primeiro(m.garcomNome) || 'ninguém ainda'}</Txt></Txt>
          {minha && <Pressable accessibilityRole="button" onPress={() => setQual({ f: 'passar' })} style={{ minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 5 }}>{modoDe(aut, gestor, 'passarMesa') === 'gerente' && <Cadeado />}<Txt t={14} peso="x" cor={c.acInk}>Trocar</Txt></Pressable>}
        </View>}
        {pessoa && <Pressable accessibilityRole="button" accessibilityLabel={alergia ? `Alergia: ${alergia}. Mudar` : 'Marcar alergia'} onPress={() => setQual({ f: 'alergia' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 46, paddingHorizontal: 12, borderRadius: 14, backgroundColor: alergia ? COR.bad : c.sf }}><TriangleAlert size={17} color={alergia ? '#fff' : c.mu} /><Txt t={13.5} peso={alergia ? 'x' : 'n'} cor={alergia ? '#fff' : c.ink} style={{ flex: 1 }}>{alergia ? `${primeiro(pessoa.nome) || 'Cliente'} tem alergia: ${alergia}` : `Alergia de ${primeiro(pessoa.nome) || 'cliente'}?`}</Txt><Txt t={13} peso="x" cor={alergia ? '#fff' : c.acInk}>{alergia ? 'Mudar' : 'Marcar'}</Txt></Pressable>}

        {!aberta(m) ? <Vazio titulo={`Mesa ${m.numero}: ${NOME_STATUS[m.status].toLowerCase()}`} texto="Ela não está aberta agora." acao={() => g.abrirMesa(mesaId)} rotulo="Ver o que dá para fazer" tam={60} /> : <>
          {(tarefas.length > 0 || prontos.length > 0) && alvo === MESA && <Cartao style={{ gap: 8, padding: 10 }}><Secao titulo="Agora" />
            {prontos.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 9, borderRadius: 16, backgroundColor: c.rs, borderLeftWidth: 3, borderLeftColor: COR.ok }}><Foto uri={prontos[0].foto} nome={prontos[0].nome} tam={42} /><View style={{ flex: 1, minWidth: 0 }}><Txt t={14.5} peso="x">{plural(prontos.length, 'prato pronto', 'pratos prontos')} para levar</Txt><Txt t={12.5} mu numberOfLines={1}>{prontos.map(i => i.nome).join(' · ')}</Txt></View>{prontos.some(podePegar) ? <Botao alto={44} cor={COR.ok} rotulo="Peguei" onPress={() => { const l = prontos.filter(podePegar); void agir({ comando: ped('pegar-prato', { itemIds: l.map(i => i.id) }), itens: [], rotulo: `A caminho da mesa ${m.numero}`, semDesfazer: true }); }} /> : <Botao alto={44} cor={COR.ok} rotulo="Entreguei" onPress={entregarTudo} />}</View>}
            {tarefas.map(t => <LinhaTarefa key={t.id} t={t} semMesa />)}
          </Cartao>}
          {esperando.map(a => <View key={a.chave} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: c.warnBg }}><WifiOff size={18} color={c.warnInk} /><View style={{ flex: 1 }}><Txt t={14} peso="x">{a.rotulo.replace(/^Mesa [^:]+: /, '')}</Txt><Txt t={12.5} cor={c.warnInk}>Ainda não chegou à cozinha · vai quando a internet voltar</Txt></View></View>)}
          {!mesa ? (erro ? <Vazio titulo={erro.codigo === 'REDE' ? 'Sem conexão' : 'A mesa não abriu'} texto={erro.codigo === 'REDE' ? 'Esta mesa ainda não foi guardada neste aparelho.' : erro.message} acao={() => void lerMesa(mesaId)} tam={60} /> : <View accessibilityRole="progressbar" accessibilityLabel="Abrindo a mesa" style={{ gap: 10 }}><Skel h={62} r={16} /><Skel h={62} r={16} /><SkeletonLines lines={2} /></View>)
            : !visiveis.length && !esperando.length && !ocupados.size ? <Vazio titulo={pessoa ? `${primeiro(pessoa.nome) || 'Cliente'} ainda não pediu` : 'Nada pedido ainda'} texto="Toque em ＋ para lançar o primeiro pedido." tam={60} />
              : <>{visiveis.length > 0 && <Txt t={12.5} mu>Arraste o item pela alça até a pessoa, ou toque nele.</Txt>}
                {grupos.map(s => <Grupo key={s.k} titulo={s.titulo} n={s.itens.length} fecha={s.k === 'entregue'} acao={s.k === 'pronto' && alvo === MESA && prontos.length > 1 ? <Botao alto={44} tipo="sec" rotulo="Só uma parte" onPress={() => setQual({ f: 'parte' })} style={{ paddingHorizontal: 12 }} /> : undefined}>
                  {s.itens.map(i => <ItemDaMesa key={i.id} i={i} mesa={mesa} agora={g.agora} naFila={naFila.has(i.id)} onMenu={() => setQual({ f: 'menu', i })} onEntregar={() => entregar([i], `Levou ${i.nome}`)} onSoltar={id => soltarEm(i, id)} />)}
                </Grupo>)}</>}
        </>}
      </ScrollView>
      {aberta(m) && <View style={{ flexDirection: g.ajustes.canhoto ? 'row-reverse' : 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: c.ln, backgroundColor: c.bg }}>
        {prontos.length ? <><Botao alto={52} icone={HandPlatter} rotulo={prontos.length > 1 ? 'Entreguei tudo' : 'Entreguei'} cor={COR.ok} onPress={entregarTudo} style={{ flex: 1 }} /><Icone icone={ClipboardPlus} rotulo="Lançar pedido" onPress={() => irParaLancar(mesaId, { pessoa: pessoa?.id })} /></>
          : <Botao alto={52} icone={ClipboardPlus} rotulo="Lançar pedido" onPress={() => irParaLancar(mesaId, { pessoa: pessoa?.id })} style={{ flex: 1 }} />}
        {rodada && !prontos.length && <Icone icone={Repeat} rotulo="Mais uma rodada" onPress={() => irParaLancar(mesaId, { rodada: true })} />}
        <Botao alto={52} tipo="sec" icone={Zap} rotulo="Atender" onPress={() => { vibrar(); setQual({ f: 'atender' }); }} />
      </View>}
    </View></AreaDeArrasto>

    {motivo ? <FolhaMotivoMesa p={motivo} onFechar={() => setMotivo(null)} /> : !qual || !focada ? null
      : qual.f === 'menu' && mesa ? <MenuDoItem i={qual.i} mesa={mesa} opcoes={menuDoItem(qual.i, mesa, aut, gestor)} onFechar={fechar} onEscolher={o => escolherDoMenu(qual.i, o)} />
        : qual.f === 'de' && mesa ? <FolhaDeQuem i={qual.i} mesa={mesa} onFechar={fechar} onEscolher={(id, n) => { const i = qual.i; fechar(); paraConta(i, [id], n, n === 'mesa toda' ? 'itemMesa' : 'itemPessoa'); }} />
          : qual.f === 'dividir' && mesa ? <FolhaDividir i={qual.i} mesa={mesa} onFechar={fechar} onOk={ids => { const i = qual.i; fechar(); paraConta(i, ids, '', 'itemPessoa'); }} />
            : qual.f === 'outra' ? <FolhaOutraMesa titulo="Mandar para qual mesa?" texto={`${qual.i.qtd}× ${qual.i.nome}`} exceto={mesa?.mesas.map(x => x.mesaId) ?? [mesaId]} onFechar={fechar} onEscolher={(id, numero, versao) => { const i = qual.i; fechar(); void agir({ comando: ped('mover-item-mesa', { itemId: i.id, paraMesaId: id, versaoMesa: m.versao, versaoParaMesa: versao }), item: i, acao: 'itemOutraMesa', rotulo: `${i.nome} foi para a mesa ${numero}` }); }} />
              : qual.f === 'mudar' ? <FolhaMudar i={qual.i} gerente={modoDe(aut, gestor, 'editar', qual.i) === 'gerente'} onFechar={fechar} onOk={(qtd, obs) => { const i = qual.i; fechar(); void agir({ comando: ped('editar-item', { itemId: i.id, qtd, obs }), item: i, acao: 'editar', rotulo: `Mudou ${i.nome}` }); }} />
                : qual.f === 'parte' && mesa ? <FolhaParte itens={prontos} mesa={mesa} onFechar={fechar} onOk={(levou, faltou) => { fechar(); entregar(levou, faltou.length ? `Levou ${levou.length} de ${levou.length + faltou.length} · faltou ${faltou.map(i => i.nome.toLowerCase()).join(', ')}` : 'Levou tudo'); }} />
                  : qual.f === 'voltou' && mesa ? <FolhaQualItem titulo="Qual prato voltou?" itens={mesa.itens.filter(i => i.estado === 'pronto' || i.estado === 'entregue')} mesa={mesa} onFechar={fechar} onEscolher={i => { fechar(); voltou(i); }} />
                    : qual.f === 'cortesia' && mesa ? <FolhaQualItem titulo="Cortesia de qual item?" itens={mesa.itens.filter(i => !i.cortesia && !i.esperandoGerente)} mesa={mesa} onFechar={fechar} onEscolher={i => { fechar(); cortesia(i); }} />
                    : qual.f === 'anotar' ? <FolhaAnotar onFechar={fechar} onOk={(tipo, rot) => { fechar(); void agir({ comando: ses('anotar-mesa', { mesaId, tipo }), rotulo: `Anotado: ${rot.toLowerCase()}` }); }} />
                      : qual.f === 'alergia' && pessoa ? <FolhaAlergia p={{ ...pessoa, alergia: alergia || null }} onFechar={fechar} onOk={texto => { fechar(); void agir({ comando: ses('marcar-alergia', { pessoaId: pessoa.id, texto }), rotulo: texto ? `Alergia de ${primeiro(pessoa.nome) || 'cliente'}: ${texto}` : 'Alergia retirada', semDesfazer: true }); }} />
                        : qual.f === 'pessoa' ? <FolhaPessoa numero={m.numero} onFechar={fechar} onOk={nome => { fechar(); void agir({ comando: ses('incluir-pessoa', { mesaId, ...(nome ? { nome } : {}), individual: true }), rotulo: `${nome || 'Mais uma pessoa'} na mesa ${m.numero}`, semDesfazer: true }); }} />
                          : qual.f === 'passar' ? <FolhaColegas aberta titulo={`Passar a mesa ${m.numero}`} texto="A mesa inteira vai para o colega, que é avisado." onFechar={fechar} onEscolher={(id, nome) => { const x = passarMesa(mesaId, m.numero, m.versao, id); fechar(); void agir({ comando: x.comando, acao: 'passarMesa', rotulo: x.feito(nome) }); }} />
                            : qual.f === 'juntar' ? <FolhaOutraMesa titulo="Juntar com qual mesa?" texto={`A conta da mesa ${m.numero} e da outra viram uma só.`} exceto={mesa?.mesas.map(x => x.mesaId) ?? [mesaId]} onFechar={fechar} onEscolher={(id, numero, versao) => { fechar(); void agir({ comando: ses('juntar-mesas', { mesaIds: [mesaId, id], versoes: { [mesaId]: m.versao, [id]: versao } }), acao: 'juntarMesas', rotulo: `Mesa ${m.numero} junta com a ${numero}` }); }} />
                              : qual.f === 'atender' ? <Atender m={m} mesa={mesa} prontos={prontos} cadeado={a => modoDe(aut, gestor, a) === 'gerente'} onFechar={fechar} onIr={setQual} onEntregarTudo={() => { fechar(); entregarTudo(); }}
                                onFazer={(comando, rotulo, acao) => { fechar(); void agir({ comando, rotulo, acao }); }} /> : null}
  </View>;
}

function Icone({ icone: I, rotulo, onPress }: { icone: LucideIcon; rotulo: string; onPress: () => void }) {
  const { c } = useCores();
  return <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={() => { vibrar(); onPress(); }} style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.hover, opacity: pressed ? .7 : 1 })}><I size={21} color={c.ink} /></Pressable>;
}

/** Mesa toda · pessoas · Outra mesa: tocar mostra só o que é da pessoa; arrastar um item até aqui passa para ela. */
function BarraDePessoas({ mesa, alvo, onAlvo, onMais }: { mesa: MesaDetalhe | null; alvo: string; onAlvo: (a: string) => void; onMais: () => void }) {
  const { c } = useCores(), a = useArrasto();
  const chip = (id: string, rotulo: string, alergia: string, onPress: () => void, I?: LucideIcon) => {
    const on = alvo === id, sobre = a.sobre === id;
    return <View key={id} ref={v => a.registrar(id, v)} collapsable={false}><Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${rotulo}${alergia ? `, alergia: ${alergia}` : ''}`} onPress={() => { vibrar(); onPress(); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingLeft: 7, paddingRight: 14, borderRadius: 24, borderWidth: 2, borderStyle: a.arrastando && !sobre ? 'dashed' : 'solid', borderColor: sobre ? COR.ok : a.arrastando ? c.ac : 'transparent', backgroundColor: sobre ? c.okBg : on ? c.ac : c.sf, transform: [{ scale: sobre ? 1.06 : 1 }] }}>
      {I ? <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: on ? 'rgba(0,0,0,.12)' : c.hover, alignItems: 'center', justifyContent: 'center' }}><I size={16} color={on && !sobre ? c.onAc : c.ink} /></View> : <Avatar nome={rotulo} tam={32} />}
      <Txt t={14.5} peso="x" cor={on && !sobre ? c.onAc : c.ink}>{rotulo}</Txt>
      {!!alergia && <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: COR.bad, alignItems: 'center', justifyContent: 'center' }}><Txt t={12} peso="x" cor="#fff">!</Txt></View>}
    </Pressable></View>;
  };
  // Arrastando: todos à vista de uma vez, por cima do resto, sem empurrar a lista
  if (a.arrastando) return <View style={{ height: 60, zIndex: 40 }}><View style={{ position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.ln }}>
    {chip(MESA, 'Mesa toda', '', () => {}, UtensilsCrossed)}{(mesa?.pessoas ?? []).map(p => chip(p.id, primeiro(p.nome) || 'Cliente', alergiaDe(mesa, p.id), () => {}))}{chip(OUTRA, 'Outra mesa', '', () => {}, ArrowLeftRight)}
  </View></View>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center' }}>
    {chip(MESA, 'Mesa toda', '', () => onAlvo(MESA), UtensilsCrossed)}
    {(mesa?.pessoas ?? []).map(p => chip(p.id, primeiro(p.nome) || 'Cliente', alergiaDe(mesa, p.id), () => onAlvo(alvo === p.id ? MESA : p.id)))}
    <Pressable accessibilityRole="button" accessibilityLabel="Incluir uma pessoa" onPress={() => { vibrar(); onMais(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: 24, backgroundColor: c.sf }}><Plus size={16} color={c.ink} /><Txt t={14.5} peso="x">Pessoa</Txt></Pressable>
  </ScrollView>;
}

function Grupo({ titulo, n, fecha, acao, children }: { titulo: string; n: number; fecha: boolean; acao?: React.ReactNode; children: React.ReactNode }) {
  const { c } = useCores(), [aberto, setAberto] = useState(!fecha);
  const cab = <><Secao titulo={titulo} n={n} /><View style={{ flex: 1 }} /></>;
  return <View style={{ gap: 7 }}>
    {fecha ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} onPress={() => setAberto(!aberto)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>{cab}{aberto ? <ChevronUp size={18} color={c.mu} /> : <ChevronDown size={18} color={c.mu} />}</Pressable>
      : <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, minHeight: 34 }}>{cab}{acao}</View>}
    {aberto && children}
  </View>;
}

function ItemDaMesa({ i, mesa, agora, naFila, onMenu, onEntregar, onSoltar }: { i: ItemMesa; mesa: MesaDetalhe; agora: number; naFila: boolean; onMenu: () => void; onEntregar: () => void; onSoltar: (alvo: string) => void }) {
  const { c } = useCores(), min = i.estado === 'pronto' && i.tPronto ? Math.max(0, (agora - Date.parse(i.tPronto)) / 60000) : null;
  const cartao = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingLeft: 9, paddingVertical: 7, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1, borderColor: i.esperandoGerente ? COR.warn : c.ln, opacity: naFila ? .7 : 1 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${i.qtd} ${i.nome}, ${donoDe(i, mesa)}, ${rotuloEstado(i)}`} onPress={onMenu} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Foto uri={i.foto} nome={i.nome} tam={42} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt t={14.5} peso="x">{i.qtd}× {i.nome}</Txt><Txt t={12.5} mu>{donoDe(i, mesa)} · {rotuloEstado(i)}{min !== null ? ` · ${min < 1 ? 'agora' : haQuanto(min)}` : ''}</Txt>
        {!!i.obs && <Txt t={12.5} mu>{i.obs}</Txt>}
        {!!i.alergia && <Txt t={12.5} peso="x" cor={c.badInk}>Alergia: {i.alergia}</Txt>}
        {i.refazer > 0 && i.estado !== 'entregue' && <Txt t={12.5} peso="x" cor={c.badInk}>Refazer{i.motivoVoltou ? `: ${i.motivoVoltou.toLowerCase()}` : ''}</Txt>}
        {(i.esperandoGerente || i.cortesia || naFila) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 }}>
          {i.esperandoGerente && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20, backgroundColor: c.warnBg }}><Lock size={12} color={c.warnInk} /><Txt t={11.5} peso="x" cor={c.warnInk}>esperando o gerente</Txt></View>}
          {i.cortesia && <Pilula texto="Cortesia" tom="ok" />}{naFila && <Pilula texto="vai quando a internet voltar" tom="aviso" />}
        </View>}
      </View>
    </Pressable>
    {mostraEntreguei(i) && !naFila && <Botao alto={44} cor={COR.ok} rotulo="Entreguei" onPress={onEntregar} style={{ paddingHorizontal: 11 }} />}
    <Alca rotulo={`${i.qtd}× ${i.nome}`} onTocar={onMenu} onSoltar={onSoltar} />
  </View>;
  return podeEntregar(i) && !naFila ? <Deslizar raio={16} dir={{ rotulo: 'Entreguei', icone: HandPlatter, cor: COR.ok, fn: onEntregar }}>{cartao}</Deslizar> : cartao;
}

function Atender({ m, mesa, prontos, cadeado, onFechar, onIr, onEntregarTudo, onFazer }: { m: MesaSalao; mesa: MesaDetalhe | null; prontos: ItemMesa[]; cadeado: (a: AcaoItem) => boolean; onFechar: () => void; onIr: (q: Qual) => void; onEntregarTudo: () => void; onFazer: (c: Comando, rotulo: string, acao?: AcaoItem) => void }) {
  const g = useGarcom(), { c } = useCores(), vivos = (mesa?.itens ?? []).filter(i => i.estado === 'pronto' || i.estado === 'entregue'), chamados = (g.retrato?.resumo.chamados ?? []).filter(x => x.mesaId === m.mesaId), tem = (mesa?.itens.length ?? 0) > 0, n = m.numero, juntas = (mesa?.mesas.length ?? 0) > 1;
  const B = (k: string, rotulo: string, I: LucideIcon, cor: string, fn: () => void, o: { pri?: boolean; sub?: string; cad?: boolean } = {}) => <Pressable key={k} accessibilityRole="button" accessibilityLabel={o.cad ? `${rotulo}, o gerente aprova` : rotulo} onPress={() => { vibrar(); fn(); }} style={({ pressed }) => ({ width: '48.4%', minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: o.pri ? cor + '22' : c.sf, borderWidth: 1.5, borderColor: o.pri ? cor : c.ln, opacity: pressed ? .7 : 1 })}>
    <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: cor + '26', alignItems: 'center', justifyContent: 'center' }}><I size={19} color={cor} /></View><View style={{ flex: 1, minWidth: 0 }}><Txt t={13.5} peso="x">{rotulo}</Txt>{!!(o.cad ? 'o gerente aprova' : o.sub) && <Txt t={11.5} mu>{o.cad ? 'o gerente aprova' : o.sub}</Txt>}</View>{o.cad && <Cadeado tam={14} />}
  </Pressable>;
  const sec = (titulo: string, l: React.ReactNode[]) => <View style={{ gap: 8 }}><Secao titulo={titulo} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{l}</View></View>;
  return <Folha aberta titulo={`Atender a mesa ${n}`} texto={`${plural(m.qtdPessoas, 'pessoa', 'pessoas')} · ${NOME_STATUS[m.status].toLowerCase()}`} onFechar={onFechar}>
    {sec('Pedido', [B('lancar', 'Lançar pedido', ClipboardPlus, COR.ac, () => { onFechar(); irParaLancar(m.mesaId); }, { pri: true }), ultimaRodada(mesa, null).length > 0 && B('rodada', 'Mais uma rodada', Repeat, '#0ea5b7', () => { onFechar(); irParaLancar(m.mesaId, { rodada: true }); }, { sub: 'Repetir as bebidas' })])}
    {sec('Aconteceu', [
      prontos.length > 0 && B('tudo', `Entreguei tudo (${prontos.length})`, HandPlatter, COR.ok, onEntregarTudo, { pri: true }),
      prontos.length > 1 && B('parte', 'Entreguei só uma parte', HandPlatter, COR.ok, () => onIr({ f: 'parte' }), { sub: 'Marque o que levou' }),
      vivos.length > 0 && B('voltou', 'Prato voltou', RotateCcw, COR.bad, () => onIr({ f: 'voltou' }), { sub: 'A cozinha refaz primeiro', cad: cadeado('pratoVoltou') }),
      !m.alertas.includes('conta_pedida') && m.status !== 'aguardando_pagamento' && tem && B('conta', 'Pediram a conta', CreditCard, COR.warn, () => onFazer({ familia: 'sessoes', rota: 'pedir-conta', corpo: { mesaId: m.mesaId, versaoMesa: m.versao } }, `Mesa ${n} pediu a conta`)),
      chamados.length > 0 && B('chamado', 'Atendi o chamado', Bell, COR.bad, () => onFazer({ familia: 'sessoes', rota: 'atender-chamado', corpo: chamados.length > 1 ? { mesaId: m.mesaId } : { chamadoId: chamados[0].id } }, `Chamado da mesa ${n} atendido`), { sub: chamados[0].motivo ?? undefined, pri: true }),
      B('anotar', 'Anotar reclamação ou elogio', Pencil, '#0ea5b7', () => onIr({ f: 'anotar' })),
    ])}
    {extensoes.abrirConta && sec('Cobrar', [B('fechar', 'Fechar conta', CreditCard, COR.ok, () => { onFechar(); extensoes.abrirConta!(m.mesaId); }, { pri: tem, sub: tem ? 'Dividir e cobrar' : 'Ainda sem consumo' })])}
    {sec('Mesa', [
      B('pessoa', 'Incluir uma pessoa', UserPlus, '#0ea5b7', () => onIr({ f: 'pessoa' })),
      B('passar', 'Passar a mesa para…', ArrowLeftRight, '#8b5cf6', () => onIr({ f: 'passar' }), { cad: cadeado('passarMesa') }),
      juntas ? B('separar', 'Separar as mesas', Split, '#0ea5b7', () => onFazer({ familia: 'sessoes', rota: 'separar-mesas', corpo: { mesaId: m.mesaId, versaoMesa: m.versao } }, `Mesa ${n} separada`, 'juntarMesas'), { cad: cadeado('juntarMesas') })
        : B('juntar', 'Juntar com outra mesa', Layers, '#0ea5b7', () => onIr({ f: 'juntar' }), { cad: cadeado('juntarMesas') }),
      tem && B('cortesia', 'Cortesia', Gift, '#8b5cf6', () => onIr({ f: 'cortesia' }), { cad: cadeado('cortesia') }),
    ])}
  </Folha>;
}
