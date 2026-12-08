// Cartões de tarefa de Agora: "Próxima coisa" (grande), linha da fila e "Aproveite o caminho".
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Clock, Ellipsis, Footprints, Map as IconeMapa, RotateCcw, Send, X, Zap } from 'lucide-react-native';
import { Deslizar } from './Deslizar';
import { extensoes } from './extensoes';
import { ADIAR_MIN, useGarcom } from './GarcomContext';
import { Botao, Cartao, Folha, FolhaColegas, FolhaMotivo, Fotos, ICONES, Linha, Tempo, Tile, Txt } from './pecas';
import { acaoDe, acaoDeslizar, AcaoTarefa, frase, haQuanto, noSetor, oQue, passarPara, Tarefa, TIPO } from './regras';
import { COR, useCores } from './tema';

const ICONE_TIPO = { chamado: 'sino', aprovar: 'pedidos', entregar: 'prato', conta: 'conta', limpeza: 'vassoura', sem_pedido: 'sino' } as const;
export const corDaTarefa = (t: Tarefa) => TIPO[t.tipo].cor;
export const IconeTarefa = ({ t, tam = 34 }: { t: Tarefa; tam?: number }) => <Tile icone={t.tipo === 'sem_pedido' ? Clock : ICONES[ICONE_TIPO[t.tipo]]} cor={corDaTarefa(t)} tam={tam} />;

/** Rodar a ação de uma tarefa: manda o comando ou abre a tela certa. */
export function useRodar() {
  const g = useGarcom(), router = useRouter();
  return (t: Tarefa, a: AcaoTarefa = acaoDe(t)) => {
    if (a.comando) { void g.fazer(a.comando, { mensagem: a.mensagem ?? a.rotulo, tarefaId: a.semDesfazer ? undefined : t.id, semDesfazer: a.semDesfazer }); return; }
    if (a.abre === 'lancar') router.navigate({ pathname: '/(garcom)/lancar', params: { mesa: t.mesaId } });
    else if (t.tipo === 'conta' && extensoes.abrirConta) extensoes.abrirConta(t.mesaId);
    else g.abrirMesa(t.mesaId);
  };
}

/** "Esfriando": enche conforme o prato pronto espera. */
export function Esfriando({ t }: { t: Tarefa }) {
  const { c } = useCores();
  if (t.tipo !== 'entregar') return null;
  const cor = t.cor === 'verde' ? COR.ok : t.cor === 'amarelo' ? COR.warn : COR.bad;
  return <View accessibilityLabel={t.aCaminho ? 'A caminho' : 'Esfriando'} style={{ height: 14, marginTop: 5, borderRadius: 7, overflow: 'hidden', backgroundColor: c.hover, justifyContent: 'center' }}>
    <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(Math.max(.06, t.esfriando) * 100)}%`, borderRadius: 7, backgroundColor: cor, opacity: .75 }} />
    <Txt t={10} peso="x" style={{ paddingHorizontal: 7, lineHeight: 14 }}>{t.aCaminho ? 'a caminho' : 'esfriando'}</Txt>
  </View>;
}

/** Tarefa que acabou de chegar brilha por 1 s. */
function Brilho({ id, raio, children }: { id: string; raio: number; children: React.ReactNode }) {
  const g = useGarcom(), { c, reduz } = useCores(), v = useRef(new Animated.Value(0)).current, nova = g.novas.has(id);
  useEffect(() => { if (!nova || reduz) return; v.setValue(1); Animated.timing(v, { toValue: 0, duration: 1000, useNativeDriver: true }).start(); }, [nova, reduz, v]);
  return <View>{children}<Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: raio, borderWidth: 2, borderColor: c.ac, backgroundColor: c.acBg, opacity: v }} /></View>;
}

/** Tudo que dá para fazer com uma tarefa além do botão: passar, adiar, ver a mesa, recusar. Um passo de cada vez, sem janela sobre janela. */
export function MaisDaTarefa({ t, onFechar }: { t: Tarefa; onFechar: () => void }) {
  const g = useGarcom(), [passo, setPasso] = useState<'menu' | 'passar' | 'recusar'>('menu');
  if (passo === 'passar') {
    const p = passarPara(t, '');
    return <FolhaColegas aberta titulo={p.titulo} texto={p.texto} onFechar={onFechar} onEscolher={(id, nome) => { const x = passarPara(t, id); onFechar(); void g.fazer(x.comando, { mensagem: x.feito(nome), tarefaId: t.id }); }} />;
  }
  if (passo === 'recusar') return <FolhaMotivo aberta obrigatorio perigo titulo={`Recusar o pedido da mesa ${t.mesaNumero}`} texto="O cliente vê o motivo no celular dele." sugestoes={['Acabou na cozinha', 'Pedido em dobro', 'Cliente desistiu', 'Fora do horário']} ok="Recusar" onFechar={onFechar}
    onOk={m => { onFechar(); void g.fazer({ familia: 'pedidos', rota: 'recusar-pedido', corpo: { pedidoId: t.pedido!.pedidoId, motivo: m } }, { mensagem: `Recusando: ${m}`, tarefaId: t.id }); }} />;
  return <Folha aberta titulo={`Mesa ${t.mesaNumero} · ${TIPO[t.tipo].rotulo}`} texto={oQue(t)} onFechar={onFechar}>
    <Cartao style={{ padding: 0 }}>
      {t.tipo === 'chamado' && !t.chamado?.aCaminhoPor && <Linha icone={Footprints} cor={COR.info} titulo="Estou indo" texto="Os colegas veem que você está a caminho" onPress={() => { onFechar(); void g.fazer({ familia: 'sessoes', rota: 'caminho-chamado', corpo: { chamadoId: t.chamado!.id } }, { mensagem: `Você está indo na mesa ${t.mesaNumero}`, semDesfazer: true }); }} />}
      <Linha icone={Send} cor="#0ea5b7" titulo="Passar para…" texto="Um colega que está com ponto" onPress={() => setPasso('passar')} />
      {t.adiadaAte ? <Linha icone={RotateCcw} cor={COR.info} titulo="Voltar já" onPress={() => { onFechar(); g.voltarAdiada(t.id); }} /> : <Linha icone={Clock} cor="#64748b" titulo={`Adiar ${ADIAR_MIN} min`} texto="Volta sozinha" onPress={() => { onFechar(); g.adiar(t); }} />}
      <Linha icone={IconeMapa} cor={COR.ac} titulo={`Ver a mesa ${t.mesaNumero}`} ultima={t.tipo !== 'aprovar'} onPress={() => { onFechar(); g.abrirMesa(t.mesaId); }} />
      {t.tipo === 'aprovar' && <Linha icone={X} cor={COR.bad} titulo="Recusar" texto="Pede o motivo" ultima onPress={() => setPasso('recusar')} />}
    </Cartao>
  </Folha>;
}

function useLados(t: Tarefa) {
  const g = useGarcom(), rodar = useRodar(), a = acaoDe(t), d = acaoDeslizar(t);
  return {
    dir: { rotulo: d.curto, icone: ICONES[d.icone], cor: d.cor, fn: () => rodar(t, d) },
    esq: t.adiadaAte ? { rotulo: 'Voltar já', icone: RotateCcw, cor: '#3b82f6', fn: () => g.voltarAdiada(t.id) } : { rotulo: `Adiar ${ADIAR_MIN} min`, icone: Clock, cor: '#64748b', fn: () => g.adiar(t) },
    a, rodar,
  };
}

export function ProximaCoisa({ t }: { t: Tarefa }) {
  const g = useGarcom(), { c } = useCores(), { dir, esq, a, rodar } = useLados(t), [mais, setMais] = useState(false), cor = corDaTarefa(t);
  return <Brilho id={t.id} raio={20}><Deslizar dir={dir} esq={esq} raio={20}>
    <Cartao borda={cor} style={{ borderRadius: 20, gap: 10, ...(t.urg >= 3 ? { borderWidth: 1.5, borderColor: COR.bad, borderTopColor: cor } : {}) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Zap size={13} color={cor} /><Txt t={11.5} peso="x" cor={cor} style={{ letterSpacing: .7 }}>PRÓXIMA COISA</Txt></View><Tempo min={t.min} cor={t.cor} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir mesa ${t.mesaNumero}`} onPress={() => g.abrirMesa(t.mesaId)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {t.levar?.length ? <Fotos itens={t.levar} tam={52} /> : t.pedido?.itens.length ? <Fotos itens={t.pedido.itens} tam={52} /> : <IconeTarefa t={t} tam={52} />}
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}><Txt t={20} peso="x">Mesa {t.mesaNumero}</Txt><Txt t={12.5} mu>{TIPO[t.tipo].rotulo}</Txt></View>
          <Txt t={14}>{oQue(t)}</Txt>
          {t.chamado?.aCaminhoPor ? <Txt t={12} mu>{t.chamado.aCaminhoMeu ? 'Você está indo' : `${t.chamado.aCaminhoPor.split(' ')[0]} está indo`}</Txt> : null}
          <Esfriando t={t} />
        </View>
      </Pressable>
      <View style={{ flexDirection: g.ajustes.canhoto ? 'row-reverse' : 'row', gap: 8 }}>
        <Botao alto={52} rotulo={a.rotulo} icone={ICONES[a.icone]} cor={a.cor} onPress={() => rodar(t, a)} style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Mais opções desta tarefa" onPress={() => setMais(true)} style={{ width: 52, height: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.hover }}><Ellipsis size={20} color={c.ink} /></Pressable>
      </View>
    </Cartao>
  </Deslizar>{mais && <MaisDaTarefa t={t} onFechar={() => setMais(false)} />}</Brilho>;
}

export function LinhaTarefa({ t, semMesa }: { t: Tarefa; semMesa?: boolean }) {
  const g = useGarcom(), { c } = useCores(), { dir, esq, a, rodar } = useLados(t), [mais, setMais] = useState(false);
  return <Brilho id={t.id} raio={16}><Deslizar dir={dir} esq={esq} raio={16}>
    <Cartao borda={corDaTarefa(t)} lado="esq" style={{ borderRadius: 16, paddingVertical: 8, paddingLeft: 10, paddingRight: 4, opacity: t.adiadaAte ? .75 : 1 }}>
      <View style={{ flexDirection: g.ajustes.canhoto ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir mesa ${t.mesaNumero}`} onPress={() => g.abrirMesa(t.mesaId)} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <IconeTarefa t={t} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><Txt t={14} peso="x">{semMesa ? TIPO[t.tipo].rotulo : `Mesa ${t.mesaNumero}`}</Txt>{t.adiadaAte ? <Tempo min={0} cor="neutro" texto={`volta em ${Math.max(1, Math.ceil((t.adiadaAte - g.agora) / 60000))} min`} /> : <Tempo min={t.min} cor={t.cor} />}</View>
            <Txt t={12.5} mu numberOfLines={2}>{semMesa || t.tipo === 'conta' ? '' : `${TIPO[t.tipo].rotulo} · `}{oQue(t)}</Txt><Esfriando t={t} />
          </View>
        </Pressable>
        <Botao alto={44} rotulo={a.curto} rotuloLeitor={a.rotulo} icone={ICONES[a.icone]} cor={a.cor} onPress={() => rodar(t, a)} style={{ paddingHorizontal: 10, maxWidth: 132 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Mais opções" onPress={() => setMais(true)} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ellipsis size={18} color={c.mu} /></Pressable>
      </View>
    </Cartao>
  </Deslizar>{mais && <MaisDaTarefa t={t} onFechar={() => setMais(false)} />}</Brilho>;
}

export function AproveiteOCaminho({ area, lista, lote }: { area: string; lista: Tarefa[]; lote: Tarefa[] }) {
  const g = useGarcom(), { c } = useCores();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingLeft: 12, borderRadius: 16, backgroundColor: c.infoBg, borderWidth: 1, borderColor: 'rgba(59,130,246,.3)' }}>
    <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: COR.info, alignItems: 'center', justifyContent: 'center' }}><Footprints size={18} color="#fff" /></View>
    <View style={{ flex: 1 }}><Txt peso="x">Aproveite o caminho</Txt><Txt t={12.5} mu>{noSetor(area)}: {lista.map(frase).join(' · ')}</Txt></View>
    {lote.length >= 2 && <Botao alto={44} rotulo={`Fazer as ${lote.length}`} icone={Zap} style={{ paddingHorizontal: 12 }}
      onPress={() => void g.fazerVarios(lote.map(t => ({ comando: acaoDe(t).comando!, tarefaId: t.id, rotulo: acaoDe(t).mensagem ?? frase(t) })), `Fiz as ${lote.length} · ${noSetor(area).toLowerCase()}`)} />}
  </View>;
}

export const esperaDe = (ts: Tarefa[]) => haQuanto(Math.max(...ts.map(t => t.min)));
