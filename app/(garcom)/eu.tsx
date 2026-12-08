// Eu: o turno (papel com carimbo), pausar, encerrar passando as mesas, avisos, ajustes e a conta. Ganhos entram no P17.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Bell, CircleAlert, Clock, Hand, History, LogOut, LucideIcon, Moon, Pause, Play, ShieldCheck, Store, Sun, Type, Wifi } from 'lucide-react-native';
import { TrocarModoLinha } from '../../src/equipe/TrocarModoLinha';
import { useEquipe } from '../../src/equipe/EquipeContext';
import { TIPOS_AVISO, vibrar, VIBRACAO } from '../../src/garcom/avisos';
import { AvisosDesligados } from '../../src/garcom/Entrada';
import { extensoes } from '../../src/garcom/extensoes';
import { useGarcom } from '../../src/garcom/GarcomContext';
import { Avatar, Botao, Cartao, Chave, Folha, Linha, Papel, Pilula, Secao, Segmentos, Txt } from '../../src/garcom/pecas';
import { dur, durCurta, minhasMesas, plural, primeiro } from '../../src/garcom/regras';
import { hora, Tela } from '../../src/garcom/Tela';
import { COR, useCores } from '../../src/garcom/tema';
import { FolhaPausa } from './agora';

export default function Eu() { return <Tela nome="eu" titulo="Eu"><Conteudo /></Tela>; }

function Conteudo() {
  const g = useGarcom(), equipe = useEquipe(), { c, dark, trocarTema } = useCores(), r = g.retrato!, p = r.ponto?.aberto ?? null, f = r.resumo.feitos;
  const [pausar, setPausar] = useState(false), [encerrar, setEncerrar] = useState(false), [indo, setIndo] = useState(false), [sair, setSair] = useState(false), [acoes, setAcoes] = useState(false);
  const pausa = p?.estado === 'pausa', min = p ? Math.max(0, (g.agora - Date.parse(p.entrada)) / 60000) : 0;
  const bater = async (acao: 'pausar' | 'voltar', motivo?: string | null) => { setIndo(true); vibrar(); const x = await g.bater(acao, motivo ? { motivo } : {}); setIndo(false); if (!x.ok) g.avisar(x.erro, 'ruim'); };
  const sols = r.resumo.solicitacoes, sessao = equipe.garcom!;
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar nome={r.resumo.nome} tam={46} /><View style={{ flex: 1 }}><Txt t={17} peso="x">{r.resumo.nome}</Txt><Txt t={12.5} mu>{!p ? 'Sem ponto' : pausa ? 'Em pausa' : 'Atendendo'} · {sessao.loja.nome}</Txt></View></View>
    {/* dono e gerente entram sem ponto: não há turno para mostrar */}
    {p && <><Papel chamada="Seu turno" titulo={`${dur(min)} de turno`} sub={`${r.resumo.nome}${p ? ` · desde ${p.entradaHora}` : ''}`} carimbo={pausa ? 'EM PAUSA' : 'ATENDENDO'} corCarimbo={pausa ? COR.warn : COR.ok}
      linhas={[['Mesas atendidas', String(f.mesasAtendidas)], ['Leva o prato em', f.mediaLevarSeg == null ? '—' : `${durCurta(f.mediaLevarSeg / 60)} em média`], ['Tarefas feitas', String(f.total)], ...(p && p.minutosPausa ? [['Pausas', dur(p.minutosPausa)] as [string, string]] : [])]} />
    <View style={{ flexDirection: 'row', gap: 8 }}><Botao tipo="sec" rotulo={pausa ? 'Voltar ao trabalho' : 'Pausar'} icone={pausa ? Play : Pause} carregando={indo} onPress={() => (pausa ? void bater('voltar') : setPausar(true))} style={{ flex: 1 }} /><Botao tipo="perigo" rotulo="Encerrar turno" icone={Clock} onPress={() => setEncerrar(true)} style={{ flex: 1 }} /></View></>}
    {extensoes.BlocoEu && <extensoes.BlocoEu />}

    <Secao titulo="Avisos" />
    {g.avisosLigados === 'ligado' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 16, backgroundColor: c.okBg }}><Bell size={16} color={c.okInk} /><Txt cor={c.okInk} style={{ flex: 1 }}>Avisos ligados, mesmo com a tela apagada.</Txt></View> : g.avisosLigados ? <AvisosDesligados /> : null}
    <Cartao style={{ padding: 0 }}>{TIPOS_AVISO.map((t, i) => <Linha key={t} icone={Bell} cor={COR.bad} titulo={`Vibrar: ${VIBRACAO[t].rotulo.toLowerCase()}`} texto={VIBRACAO[t].texto} ultima={i === TIPOS_AVISO.length - 1} direita={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Botao alto={44} tipo="fan" rotulo="Testar" rotuloLeitor={`Testar vibração: ${VIBRACAO[t].rotulo}`} onPress={() => { vibrar(VIBRACAO[t].padrao); g.avisar(`Vibrou: ${VIBRACAO[t].texto}`, 'info', undefined, 1600); }} style={{ paddingHorizontal: 8 }} /><Chave rotulo={`Vibrar: ${VIBRACAO[t].rotulo}`} valor={g.ajustes.vibracao[t]} onChange={v => g.ajustar({ vibracao: { ...g.ajustes.vibracao, [t]: v } })} /></View>} />)}</Cartao>

    <Secao titulo="Ajustes" />
    <Cartao style={{ padding: 0 }}>
      <View style={{ padding: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: c.ln }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Type size={16} color={c.mu} /><Txt t={14} peso="x">Tamanho da letra</Txt></View><Segmentos valor={g.ajustes.letra} onChange={letra => g.ajustar({ letra })} opcoes={[{ valor: 'normal', rotulo: 'Normal' }, { valor: 'grande', rotulo: 'Grande' }]} /></View>
      <Linha icone={Hand} cor="#0ea5b7" titulo="Modo canhoto" texto="Botão central e ações do lado esquerdo" direita={<Chave rotulo="Modo canhoto" valor={g.ajustes.canhoto} onChange={canhoto => g.ajustar({ canhoto })} />} />
      <Linha icone={dark ? Sun : Moon} cor="#64748b" titulo={dark ? 'Tema claro' : 'Tema escuro'} texto="Escuro é o melhor no salão à noite" onPress={trocarTema} />
      <Linha icone={Wifi} cor={g.online ? COR.ok : COR.bad} titulo={g.online ? 'Conectado' : 'Sem conexão'} texto={g.fila.length ? `${plural(g.fila.length, 'ação esperando', 'ações esperando')}. Toque para enviar` : 'O que você fizer sem internet fica na fila'} ultima onPress={() => { void g.recarregar(); void g.enviarAgora(); }} />
    </Cartao>

    <Secao titulo="Mais" />
    <Cartao style={{ padding: 0 }}>
      <Linha icone={History} cor="#0ea5b7" titulo="Minhas ações" texto={`${plural(f.total, 'registro', 'registros')} neste turno`} onPress={() => setAcoes(true)} />
      <Linha icone={Store} cor={COR.ac} titulo={sessao.loja.nome} texto="Loja deste turno" />
      <TrocarModoLinha atual="garcom" />
      <Linha icone={LogOut} cor={COR.bad} titulo="Sair" texto={sessao.conta.email} ultima onPress={() => setSair(true)} />
    </Cartao>

    <Secao titulo="Pedidos ao gerente" />
    {!sols.length ? <Txt mu>Quando algo for da gerência (desconto, cancelar depois de pronto), o pedido aparece aqui com a resposta.</Txt>
      : <Cartao style={{ padding: 0 }}>{sols.map((s, i) => <Linha key={s.id} icone={ShieldCheck} cor="#8b5cf6" titulo={s.detalhe || s.tipo} texto={`${hora(s.criadoEm)}${s.respondidaPor ? ` · ${primeiro(s.respondidaPor)}` : ''}`} ultima={i === sols.length - 1} direita={<Pilula texto={s.estado === 'pendente' ? 'Esperando' : s.estado === 'aprovada' ? 'Aprovado' : s.estado === 'cancelada' ? 'Cancelado' : 'Recusado'} tom={s.estado === 'pendente' ? 'aviso' : s.estado === 'aprovada' ? 'ok' : 'ruim'} />} />)}</Cartao>}

    <FolhaPausa aberta={pausar} onFechar={() => setPausar(false)} onPausar={m => { setPausar(false); void bater('pausar', m); }} />
    {encerrar && <Encerrar onFechar={() => setEncerrar(false)} />}
    <Folha aberta={sair} titulo="Sair da conta?" texto={p ? 'O seu ponto continua aberto. Os avisos param neste aparelho.' : 'Os avisos param neste aparelho.'} onFechar={() => setSair(false)} fechar="Voltar" rodape={<Botao tipo="perigo" rotulo="Sair" icone={LogOut} onPress={() => { setSair(false); void g.sair(); }} />}>{null}</Folha>
    <Folha aberta={acoes} titulo="Minhas ações" texto="As últimas deste turno" onFechar={() => setAcoes(false)}>{!f.ultimos.length && <Txt mu>Nada ainda neste turno.</Txt>}{f.ultimos.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.ln }}><Txt mu>{hora(x.quando)}</Txt><Txt t={14} style={{ flex: 1 }}>{x.texto}</Txt></View>)}</Folha>
  </>;
}

/** Encerrar com mesa aberta pede para passar as mesas. Sem mesa, fecha o ponto e mostra o resumo em papel. */
function Encerrar({ onFechar }: { onFechar: () => void }) {
  const g = useGarcom(), { c } = useCores(), r = g.retrato!, [para, setPara] = useState<string | null>(null), [indo, setIndo] = useState(false);
  const minhas = minhasMesas(r.salao, r.resumo.pessoaId), colegas = r.resumo.colegas.filter(x => !x.pausa), escolhido = colegas.find(x => x.pessoaId === para) ?? colegas[0] ?? null, naFila = g.fila.length;
  const passar = async () => {
    if (!escolhido) return;
    setIndo(true);
    let ok = 0;
    for (const m of minhas) if (await g.fazer({ familia: 'sessoes', rota: 'atender-mesa', corpo: { mesaId: m.mesaId, versaoMesa: m.versao, garcomId: escolhido.pessoaId } }, { mensagem: `Mesa ${m.numero} passou para ${primeiro(escolhido.nome)}`, semDesfazer: true, calado: minhas.length > 1 }) === 'feito') ok++;
    setIndo(false);
    if (ok < minhas.length) g.avisar(`${plural(ok, 'mesa passou', 'mesas passaram')} de ${minhas.length}. Confira as que ficaram.`, 'aviso');
    else g.avisar(`Suas mesas passaram para ${primeiro(escolhido.nome)}. Agora dá para encerrar.`);
  };
  const fechar = async () => { setIndo(true); vibrar([14, 40, 14]); if (!(await g.encerrarTurno())) setIndo(false); };
  if (minhas.length) return <Folha aberta titulo="Ainda tem gente contando com você" texto="Passe as mesas para um colega antes de sair. Ninguém fica sem garçom." onFechar={onFechar} fechar="Voltar" rodape={<Botao rotulo={escolhido ? `Passar ${plural(minhas.length, 'mesa', 'mesas')} para ${primeiro(escolhido.nome)}` : 'Passar as mesas'} desligado={!escolhido} carregando={indo} onPress={() => void passar()} />}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{minhas.map(m => <View key={m.mesaId} style={{ minWidth: 72, minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln }}><Txt t={18} peso="x">{m.numero}</Txt><Txt t={11.5} mu>{plural(m.qtdPessoas, 'pessoa', 'pessoas')}</Txt></View>)}</View>
    {g.contagem.total > 0 && <Nota icone={CircleAlert} texto={`${plural(g.contagem.total, 'tarefa aberta vai', 'tarefas abertas vão')} junto com as mesas.`} />}
    {!colegas.length ? <Txt mu>Nenhum colega atendendo agora. Chame o gerente.</Txt> : <><Secao titulo="Passar para" />{colegas.map(x => { const on = x.pessoaId === escolhido?.pessoaId; return <Pressable key={x.pessoaId} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPara(x.pessoaId)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 12, borderRadius: 16, backgroundColor: on ? c.acBg : c.sf, borderWidth: 1.5, borderColor: on ? c.ac : c.ln }}><Avatar nome={x.nome} tam={36} /><View style={{ flex: 1 }}><Txt t={14.5} peso="x">{primeiro(x.nome)}</Txt><Txt t={12} mu>{plural(x.mesas, 'mesa', 'mesas')}</Txt></View></Pressable>; })}</>}
  </Folha>;
  return <Folha aberta titulo="Encerrar o turno?" texto="Fecha o seu ponto agora." onFechar={onFechar} fechar="Voltar" rodape={<Botao tipo="perigo" rotulo="Encerrar turno" icone={Clock} carregando={indo} desligado={!g.online || naFila > 0} onPress={() => void fechar()} />}>
    {naFila > 0 && <Nota icone={CircleAlert} texto={`${plural(naFila, 'ação ainda está', 'ações ainda estão')} na fila. Espere a internet voltar para encerrar.`} />}
    {!g.online && !naFila && <Nota icone={CircleAlert} texto="O ponto precisa de internet." />}
    {g.contagem.total > 0 && <Nota icone={CircleAlert} texto={`Você ainda tem ${plural(g.contagem.total, 'tarefa aberta', 'tarefas abertas')}.`} />}
  </Folha>;
}
function Nota({ icone: Icone, texto }: { icone: LucideIcon; texto: string }) { const { c } = useCores(); return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 14, backgroundColor: c.warnBg }}><Icone size={15} color={c.warnInk} /><Txt cor={c.warnInk} style={{ flex: 1 }}>{texto}</Txt></View>; }
