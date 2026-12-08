// Cozinha do garçom: o que ele leva agora, os pedidos dele no fogo e o que o cliente busca (só para saber).
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Bell, Check, Clock, Flame, HandPlatter, Hourglass, Play, Send, Store } from 'lucide-react-native';
import { useRodar } from '../../src/garcom/CartoesTarefa';
import { useGarcom } from '../../src/garcom/GarcomContext';
import { Botao, Cartao, Folha, Foto, Fotos, Secao, Tempo, Txt, Vazio } from '../../src/garcom/pecas';
import { acaoDe, durCurta, Tarefa } from '../../src/garcom/regras';
import { hora, Tela } from '../../src/garcom/Tela';
import { COR, useCores } from '../../src/garcom/tema';
import type { CartaoCozinha, ItemCozinha, ItemLevar, Recado } from '../../src/garcom/tipos';

const RECADOS = ['Cliente com pressa', 'Pode soltar o principal', 'Volta, está frio', 'Alergia: confirmar'];
export default function Cozinha() { return <Tela nome="cozinha" titulo="Cozinha"><Conteudo /></Tela>; }

function Conteudo() {
  const g = useGarcom(), [recado, setRecado] = useState<{ pedidoId: string; mesa: string } | null>(null), r = g.retrato!, passou = Math.max(0, Math.floor((Date.now() - r.lidoEm) / 60000));
  const levar = g.tarefas.filter(t => t.tipo === 'entregar'), prep = r.cozinha.filter(c => c.coluna === 'preparando'), novos = r.cozinha.filter(c => c.coluna === 'novos'), retirada = porMesa(r.pedidos.retirada);
  if (!levar.length && !prep.length && !novos.length && !retirada.length) return <Vazio titulo="Nada na cozinha para você" texto="Quando uma mesa sua pedir, o pedido aparece aqui com o tempo." />;
  const recados = (id: string) => r.cozinha.find(c => c.pedidoId === id)?.recados ?? [];
  return <>
    {levar.length > 0 && <><Secao titulo="Para levar agora" icone={HandPlatter} n={levar.length} />{levar.map(t => <Levar key={t.id} t={t} recados={recados(t.levar![0].pedidoId)} onRecado={() => setRecado({ pedidoId: t.levar![0].pedidoId, mesa: t.mesaNumero })} />)}</>}
    {prep.length > 0 && <><Secao titulo="Preparando" icone={Flame} n={prep.length} />{prep.map(c => <Pedido key={c.id} c={c} passou={passou} onRecado={() => setRecado({ pedidoId: c.pedidoId, mesa: c.mesaNumero })} />)}</>}
    {novos.length > 0 && <><Secao titulo="Novos" icone={Hourglass} n={novos.length} />{novos.map(c => <Pedido key={c.id} c={c} passou={passou} onRecado={() => setRecado({ pedidoId: c.pedidoId, mesa: c.mesaNumero })} />)}</>}
    {retirada.length > 0 && <><Secao titulo="O cliente busca" icone={Store} n={retirada.length} />{retirada.map(([n, itens]) => <Cartao key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Store size={16} color={COR.info} /><View style={{ flex: 1 }}><Txt peso="x">Mesa {n} vai buscar {nomes(itens).toLowerCase()}</Txt><Txt t={12} mu>Só para você saber</Txt></View></Cartao>)}</>}
    <Folha aberta={!!recado} titulo="Recado para a cozinha" texto={recado ? `Mesa ${recado.mesa}` : undefined} onFechar={() => setRecado(null)}>
      {RECADOS.map(t => <Recadinho key={t} texto={t} onPress={() => { const x = recado!; setRecado(null); void g.fazer({ familia: 'pedidos', rota: 'recado-cozinha', corpo: { pedidoId: x.pedidoId, texto: t } }, { mensagem: `Cozinha avisada · mesa ${x.mesa}: ${t}`, semDesfazer: true }); }} />)}
      {recado && recados(recado.pedidoId).filter(x => x.tipo === 'recado').slice(-2).reverse().map((x, i) => <Txt key={i} t={12} mu>{x.texto} · {atras(x, g.agora)}</Txt>)}
    </Folha>
  </>;
}

const nomes = (l: readonly { nome: string; qtd: number }[]) => l.map(i => (i.qtd > 1 ? `${i.qtd}× ` : '') + i.nome).join(', ');
const porMesa = (l: ItemLevar[]) => { const m = new Map<string, ItemLevar[]>(); for (const i of l) m.set(i.mesaNumero, [...(m.get(i.mesaNumero) ?? []), i]); return Array.from(m); };
const minutos = (x: Recado, agora: number) => Math.max(0, Math.floor((agora - Date.parse(x.quando)) / 60000));
const atras = (x: Recado, agora: number) => { const m = minutos(x, agora); return m ? `${m} min atrás` : 'agora'; };

function Recadinho({ texto, onPress }: { texto: string; onPress: () => void }) {
  const { c } = useCores();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 16, borderRadius: 15, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, opacity: pressed ? .7 : 1 })}><Txt t={14.5} peso="x">{texto}</Txt><Send size={16} color={c.ac} /></Pressable>;
}

/** Recado do garçom vale por 30 min. */
function UltimoRecado({ recados }: { recados: Recado[] }) {
  const g = useGarcom(), { c } = useCores(), x = recados.filter(y => y.tipo === 'recado').at(-1);
  if (!x || minutos(x, g.agora) >= 30) return null;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, borderRadius: 12, backgroundColor: c.acBg }}><Bell size={13} color={c.acInk} /><Txt t={12.5} cor={c.acInk} style={{ flex: 1 }}>Você avisou: <Txt t={12.5} peso="x" cor={c.acInk}>{x.texto}</Txt></Txt><Txt t={11.5} cor={c.acInk}>{minutos(x, g.agora) ? `${minutos(x, g.agora)} min` : 'agora'}</Txt></View>;
}

function Numero({ n, cor, fundo }: { n: string; cor?: string; fundo: string }) { return <View style={{ minWidth: 44, height: 44, paddingHorizontal: 8, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: fundo }}><Txt t={17} peso="x" cor={cor}>{n}</Txt></View>; }

function Levar({ t, recados, onRecado }: { t: Tarefa; recados: Recado[]; onRecado: () => void }) {
  const g = useGarcom(), { c } = useCores(), rodar = useRodar(), a = acaoDe(t), l = t.levar!;
  const cor = t.aCaminho ? COR.info : t.cor === 'verde' ? COR.ok : t.cor === 'amarelo' ? COR.warn : COR.bad;
  return <Cartao borda={cor} style={{ gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Abrir mesa ${t.mesaNumero}`} onPress={() => g.abrirMesa(t.mesaId)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Numero n={t.mesaNumero} cor={c.okInk} fundo={c.okBg} />
      <View style={{ flex: 1 }}><Txt t={15} peso="x">{t.aCaminho ? `A caminho da mesa ${t.mesaNumero}` : `Mesa ${t.mesaNumero} · pronto`}</Txt><Txt t={12} mu>{t.aCaminho ? 'Entregue quando chegar' : `Pronto há ${durCurta(t.min).replace(/^0s$/, 'instantes')}`}</Txt></View><Fotos itens={l} tam={46} />
    </Pressable>
    <Txt t={14}>{nomes(l)}</Txt>
    {!t.aCaminho && <View accessibilityLabel="Esfriando" style={{ height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: c.hover }}><View style={{ height: 5, borderRadius: 3, width: `${Math.round(Math.max(.06, t.esfriando) * 100)}%`, backgroundColor: cor }} /></View>}
    <UltimoRecado recados={recados} />
    <View style={{ flexDirection: g.ajustes.canhoto ? 'row-reverse' : 'row', gap: 8 }}><Botao tipo="fan" rotulo="Recado" icone={Bell} onPress={onRecado} style={{ flex: 1 }} /><Botao rotulo={a.curto} icone={t.aCaminho ? Check : HandPlatter} onPress={() => rodar(t, a)} style={{ flex: 1.2 }} /></View>
  </Cartao>;
}

const ESTADO = (i: ItemCozinha) => (i.esperandoEntrada ? 'segurado' : i.estado === 'aguardando_retirada' ? 'cliente busca' : ['pronto', 'entregue'].includes(i.estado) ? 'pronto' : i.estado === 'em_preparo' ? 'no fogo' : 'na fila');
function Pedido({ c: p, passou, onRecado }: { c: CartaoCozinha; passou: number; onRecado: () => void }) {
  const g = useGarcom(), { c } = useCores(), espera = p.esperaMin + passou, razao = espera / Math.max(1, p.esperado), corT = razao <= 1 ? 'verde' : razao <= 1.5 ? 'amarelo' : 'vermelho', cor = corT === 'verde' ? COR.ok : corT === 'amarelo' ? COR.warn : COR.bad;
  const quem = p.itens.find(i => i.cliente)?.cliente;
  return <Cartao borda={cor} lado="esq" style={{ gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Abrir mesa ${p.mesaNumero}`} onPress={() => g.abrirMesa(p.mesaId)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Numero n={p.mesaNumero} fundo={c.hover} /><View style={{ flex: 1 }}><Txt t={15} peso="x">Mesa {p.mesaNumero}</Txt><Txt t={12} mu>Pediu às {hora(p.criadoEm)}{quem ? ` · ${quem.split(' ')[0]}` : ''}</Txt></View><Tempo min={espera} cor={corT} texto={`${espera} min`} />
    </Pressable>
    {p.itens.map(i => { const fim = ['pronto', 'entregue', 'aguardando_retirada'].includes(i.estado), alergia = i.alergia || (/al[eé]rg/i.test(i.obs ?? '') ? i.obs : null);
      return <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: i.esperandoEntrada ? .6 : 1 }}><Foto uri={i.foto} nome={i.nome} tam={30} /><View style={{ flex: 1 }}><Txt t={13.5} peso="x" style={fim ? { textDecorationLine: 'line-through', opacity: .7 } : undefined}>{i.qtd > 1 ? `${i.qtd}× ` : ''}{i.nome}</Txt>{alergia ? <Txt t={12} peso="x" cor={c.badInk}>{alergia}</Txt> : i.obs ? <Txt t={12} mu>{i.obs}</Txt> : null}</View><Txt t={12} mu>{ESTADO(i)}</Txt></View>; })}
    {p.coluna === 'preparando' && <View accessibilityLabel={`Tempo esperado: ${p.esperado} min`} style={{ height: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: c.hover, justifyContent: 'center' }}><View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, Math.round(razao * 100))}%`, backgroundColor: cor, opacity: .4 }} /><Txt t={10} mu style={{ textAlign: 'right', paddingRight: 8, lineHeight: 15 }}>esperado {p.esperado} min</Txt></View>}
    {p.esperandoEntrada && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Clock size={13} color={c.mu} /><Txt t={12} mu>O principal espera a entrada sair</Txt></View>}
    <UltimoRecado recados={p.recados} />
    <View style={{ flexDirection: g.ajustes.canhoto ? 'row-reverse' : 'row', gap: 8, justifyContent: 'flex-end' }}><Botao alto={44} tipo="fan" rotulo="Recado" icone={Bell} onPress={onRecado} />
      {p.esperandoEntrada && <Botao alto={44} tipo="sec" rotulo="Soltar o principal" icone={Play} onPress={() => void g.fazer({ familia: 'pedidos', rota: 'soltar-etapa', corpo: { pedidoId: p.pedidoId } }, { mensagem: `Principal liberado · mesa ${p.mesaNumero}`, semDesfazer: true })} />}</View>
  </Cartao>;
}
