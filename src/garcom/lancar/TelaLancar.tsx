// ＋ Lançar: mesa → pessoa → prato → revisar → mandar. Meta: 2 pratos e 2 bebidas em menos de 20 s, com ou sem internet.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Path } from 'react-native-svg';
import { ArrowRight, ChevronLeft, Clock, Plus, Repeat, Search, Send, Star, UtensilsCrossed, WifiOff, Wine, X } from 'lucide-react-native';
import { Skel, SkeletonLines } from '../../ui/Skeleton';
import { vibrar } from '../avisos';
import { ChegouCliente } from '../FolhasMesa';
import { useAbaAtual, useGarcom } from '../GarcomContext';
import { useDados } from '../mesa/Dados';
import { Avatar, Botao, Foto, Lemure, Secao, Txt, Vazio } from '../pecas';
import { aberta, ehMinha, nomeDaArea, plural, primeiro } from '../regras';
import { EstadoDaTela, SemInternet } from '../Tela';
import { COR, F, NOME_STATUS, useCores } from '../tema';
import { adicionar, alergiaDe, buscar, Categoria, contaDaPessoa, ItemNovo, jaPediram, LinhaCarrinho, LinhaRodada, maisPedidos, MESA, moeda, montarItens, porAlvo, precisaEscolher, precoComAdicionais, Produto, quantos, rotuloDoPedido, temEtapas, textoObs, tirarUm, total, ultimaRodada } from './carrinho';
import { Campo, Edicao, FolhaPrato, Passo } from './FolhaPrato';

type Vista = 'mesas' | 'montar' | 'rev' | 'rod' | 'enviando' | 'ok';
type Enviado = { fila: boolean; n: number; segurou: boolean };

/** Pedido começado e não mandado: sair para ver outra coisa não perde o que já foi anotado. */
const rascunhos = new Map<string, LinhaCarrinho[]>();

export function TelaLancar({ mesaInicial, rodada, pessoa, focada }: { mesaInicial: string | null; rodada: boolean; pessoa: string | null; focada: boolean }) {
  const g = useGarcom(), d = useDados(), { c, dark } = useCores(), insets = useSafeAreaInsets(), router = useRouter(), estado = EstadoDaTela();
  const [mesaId, setMesaId] = useState(mesaInicial), [vista, setVista] = useState<Vista>(mesaInicial ? 'montar' : 'mesas'), [alvo, setAlvo] = useState(pessoa ?? MESA), [cat, setCat] = useState('inicio'), [q, setQ] = useState('');
  const chave = `${g.retrato?.resumo.pessoaId ?? ''}|${mesaId ?? ''}`, [cart, setCartState] = useState<LinhaCarrinho[]>(() => (mesaInicial ? rascunhos.get(chave) ?? [] : []));
  const [folha, setFolha] = useState<{ p: Produto; linha?: LinhaCarrinho } | null>(null), [rod, setRod] = useState<LinhaRodada[]>([]), [enviado, setEnviado] = useState<Enviado | null>(null);
  const [nova, setNova] = useState<string | null>(null), [pondo, setPondo] = useState(false), [erroEnvio, setErroEnvio] = useState<string | null>(null), rolagem = useRef<ScrollView>(null), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  useAbaAtual('lancar', focada);
  const setCart = (l: LinhaCarrinho[]) => { setCartState(l); if (l.length) rascunhos.set(chave, l); else rascunhos.delete(chave); };

  const r = g.retrato, eu = r?.resumo.pessoaId ?? null, salao = r?.salao ?? [], m = mesaId ? salao.find(x => x.mesaId === mesaId) ?? null : null;
  const mesa = mesaId ? d.mesa(mesaId) : null, card = d.cardapio, { lerMesa, lerCardapio } = d;
  useEffect(() => { if (mesaId) void lerMesa(mesaId); }, [mesaId, lerMesa, r?.lidoEm]);
  useEffect(() => { void lerCardapio(); }, [lerCardapio]);

  const produto = useMemo(() => { const mapa = new Map((card?.produtos ?? []).map(p => [p.id, p])); return (id: string) => mapa.get(id); }, [card]);
  const preco = (l: LinhaCarrinho) => { const p = produto(l.produtoId); return p ? precoComAdicionais(p, l.opcoes) : 0; }, n = quantos(cart), tot = total(cart, preco), naLinha = (id: string) => quantos(cart, l => l.produtoId === id);
  const nomeDe = (a: string) => (a === MESA ? 'Mesa toda' : primeiro(mesa?.pessoas.find(p => p.id === a)?.nome) || 'Cliente');
  const rodadaDaMesa = useMemo(() => ultimaRodada(mesa, card), [mesa, card]);

  const fechar = () => { if (router.canGoBack()) router.back(); else router.replace('/(garcom)/agora'); };
  const voltar = () => { vibrar(); if (vista === 'rev' || vista === 'rod') { setVista('montar'); setRod([]); } else fechar(); };
  const escolher = (id: string) => { vibrar(); setMesaId(id); setAlvo(MESA); setCat('inicio'); setQ(''); setCartState(rascunhos.get(`${eu ?? ''}|${id}`) ?? []); setVista('montar'); };
  const abrirRodada = () => { vibrar(); if (!rodadaDaMesa.length) { g.avisar('Ainda não há bebida para repetir.', 'aviso'); return; } setRod(rodadaDaMesa); setVista('rod'); };
  // "Mais uma rodada" vindo da mesa: abre assim que a mesa chega
  const abriuRodada = useRef(false);
  useEffect(() => { if (rodada && !abriuRodada.current && mesa && card) { abriuRodada.current = true; if (rodadaDaMesa.length) { setRod(rodadaDaMesa); setVista('rod'); } else g.avisar('Ainda não há bebida para repetir.', 'aviso'); } }, [rodada, mesa, card]);   // eslint-disable-line react-hooks/exhaustive-deps

  const por = (p: Produto, a = alvo) => { vibrar(); setCart(adicionar(cart, { produtoId: p.id, qtd: 1, obs: [], outra: '', opcoes: {}, alergia: alergiaDe(mesa, a), alvo: a })); };
  const mais = (p: Produto) => { if (p.acabou) return; if (precisaEscolher(p)) { vibrar(); setFolha({ p }); } else por(p); };
  const menos = (p: Produto) => { vibrar(); setCart(tirarUm(cart, p.id)); };

  const porPessoa = async () => {
    if (!m || pondo) return;
    const nome = (nova ?? '').trim(); setPondo(true);
    const x = await g.enviar({ familia: 'sessoes', rota: 'incluir-pessoa', corpo: { mesaId: m.mesaId, ...(nome ? { nome } : {}), individual: true } }, { rotulo: `Mesa ${m.numero}: ${nome || 'mais uma pessoa'}`, semFila: true });
    if (x.r === 'feito') { await lerMesa(m.mesaId); if (typeof x.dados.pessoaId === 'string') setAlvo(x.dados.pessoaId); setNova(null); }
    else if (x.r === 'erro') g.avisar(x.codigo === 'REDE' ? 'Para pôr pessoa precisa de internet. Lance em Mesa toda e passe depois.' : x.mensagem, 'aviso', undefined, 4200);
    setPondo(false);
  };

  const mandar = async (segurar: boolean, itens: ItemNovo[], ehRodada: boolean) => {
    if (!m || !itens.length) return;
    const antes = vista, t0 = Date.now(); setVista('enviando'); setErroEnvio(null);
    const x = await g.enviar({ familia: 'pedidos', rota: ehRodada ? 'repetir-rodada' : 'lancar-pedido', corpo: { mesaId: m.mesaId, itens, ...(segurar ? { segurarPrincipal: true } : {}) } }, { rotulo: rotuloDoPedido(m.numero, itens, id => produto(id)?.nome ?? 'item') });
    await new Promise(ok => setTimeout(ok, Math.max(0, 500 - (Date.now() - t0))));
    // saiu da tela no meio: o que deu errado ainda precisa ser dito
    if (x.r === 'erro') { const msg = x.codigo === 'REDE' ? 'O servidor não respondeu. Tente de novo.' : x.mensagem; if (vivo.current) { setVista(antes); setErroEnvio(msg); } g.avisar(msg, 'ruim', undefined, 5000); void lerCardapio(); return; }
    vibrar([30, 40, 30]); rascunhos.delete(chave);
    if (!vivo.current) return;
    setEnviado({ fila: x.r === 'fila', n: itens.reduce((s, i) => s + i.qtd, 0), segurou: segurar });
    setCartState([]); setRod([]); setVista('ok'); void lerMesa(m.mesaId); void lerCardapio();
  };

  const titulo = vista === 'mesas' ? 'Pedido para qual mesa?' : vista === 'rev' ? 'Revisar pedido' : vista === 'rod' ? 'Mais uma rodada' : `Mesa ${m?.numero ?? ''}`;
  const qtdPessoas = Math.max(mesa?.pessoas.length ?? 0, m?.qtdPessoas ?? 0);
  const sub = m ? [vista === 'rev' || vista === 'rod' ? `Mesa ${m.numero}` : '', nomeDaArea(g.planta, m), qtdPessoas ? plural(qtdPessoas, 'pessoa', 'pessoas') : ''].filter(Boolean).join(' · ') : 'Suas mesas primeiro';

  const linhaProduto = (p: Produto, texto?: string | null) => {
    const k = naLinha(p.id);
    return <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 66, paddingLeft: 9, paddingRight: 8, paddingVertical: 7, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1.5, borderColor: k ? c.ac : 'transparent', opacity: p.acabou ? .6 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${p.nome}, ${moeda(p.preco)}${p.acabou ? ', acabou' : ''}`} disabled={p.acabou} onPress={() => { vibrar(); setFolha({ p }); }} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Foto uri={p.foto} nome={p.nome} tam={46} />
        <View style={{ flex: 1, minWidth: 0 }}><Txt t={14.5} peso="x" numberOfLines={2} style={p.acabou ? { textDecorationLine: 'line-through' } : undefined}>{p.nome}</Txt>{!!(texto ?? p.descricao) && <Txt t={12.5} mu numberOfLines={1}>{texto ?? p.descricao}</Txt>}</View>
        {p.acabou ? <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20, backgroundColor: c.badBg }}><Txt t={12} peso="x" cor={c.badInk}>Acabou</Txt></View> : <Txt t={13.5} mu>{moeda(p.preco)}</Txt>}
      </Pressable>
      {!p.acabou && (k ? <Passo nome={p.nome} qtd={k} min={0} onMudar={x => (x > k ? mais(p) : menos(p))} />
        : <Pressable accessibilityRole="button" accessibilityLabel={`Adicionar ${p.nome}`} onPress={() => mais(p)} style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ac, opacity: pressed ? .75 : 1 })}><Plus size={22} color={c.onAc} /></Pressable>)}
    </View>;
  };
  const fotoCat = (x: Categoria, tam: number) => (x.foto ? <Image accessibilityIgnoresInvertColors source={{ uri: x.foto }} style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: c.rs }} />
    : <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: c.acBg, alignItems: 'center', justifyContent: 'center' }}>{x.emoji ? <Txt t={tam * .5}>{x.emoji}</Txt> : x.bebida ? <Wine size={tam * .5} color={c.acInk} /> : <UtensilsCrossed size={tam * .5} color={c.acInk} />}</View>);

  const Pessoas = () => {
    const chip = (id: string, rotulo: string, alergia: string) => {
      const k = quantos(cart, l => l.alvo === id), on = alvo === id;
      return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${rotulo}${alergia ? `, alergia: ${alergia}` : ''}`} onPress={() => { vibrar(); setAlvo(id); }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingLeft: 7, paddingRight: 14, borderRadius: 24, borderWidth: 2, borderColor: on ? c.ac : 'transparent', backgroundColor: on ? c.acBg : c.sf }}>
        {id === MESA ? <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.hover, alignItems: 'center', justifyContent: 'center' }}><UtensilsCrossed size={16} color={c.ink} /></View> : <Avatar nome={rotulo} tam={32} />}
        <Txt t={14.5} peso="x">{rotulo}</Txt>
        {!!alergia && <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: COR.bad, alignItems: 'center', justifyContent: 'center' }}><Txt t={12} peso="x" cor="#fff">!</Txt></View>}
        {k > 0 && <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.ac, alignItems: 'center', justifyContent: 'center' }}><Txt t={12} peso="x" cor={c.onAc}>{k}</Txt></View>}
      </Pressable>;
    };
    return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center' }}>
      {chip(MESA, 'Mesa toda', '')}{(mesa?.pessoas ?? []).map(p => chip(p.id, primeiro(p.nome) || 'Cliente', alergiaDe(mesa, p.id)))}
      <Pressable accessibilityRole="button" accessibilityLabel="Pôr mais uma pessoa" onPress={() => { vibrar(); setNova(nova === null ? '' : null); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: 24, backgroundColor: c.sf }}><Plus size={16} color={c.ink} /><Txt t={14.5} peso="x">Pessoa</Txt></Pressable>
    </ScrollView>;
  };

  let corpo: React.ReactNode = null, barra: React.ReactNode = null;
  if (estado) corpo = estado;
  else if (vista === 'mesas') {
    const abertas = salao.filter(x => aberta(x) && !x.juntaCom), minhas = abertas.filter(x => ehMinha(x, eu)), outras = abertas.filter(x => !ehMinha(x, eu));
    const grade = (l: typeof abertas, minha: boolean) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{l.map(x => <Pressable key={x.mesaId} accessibilityRole="button" accessibilityLabel={`Mesa ${x.numero}`} onPress={() => escolher(x.mesaId)} style={({ pressed }) => ({ width: '30.8%', minHeight: 82, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 2, borderColor: minha ? c.ac : c.ln, opacity: pressed ? .7 : 1 })}><Txt t={26} peso="x">{x.numero}</Txt><Txt t={12} mu>{x.qtdPessoas ? plural(x.qtdPessoas, 'pessoa', 'pessoas') : minha ? 'aberta' : primeiro(x.garcomNome)}</Txt></Pressable>)}</View>;
    corpo = <>{minhas.length ? grade(minhas, true) : <Vazio titulo="Você não tem mesa aberta" texto="Abra uma mesa em Agora ou no Salão." tam={52} />}
      {outras.length > 0 && <><Secao titulo="Mesas de colegas" />{grade(outras, false)}</>}</>;
  } else if (!m) corpo = <Vazio titulo="Mesa não encontrada" texto="Ela pode ter sido fechada ou mudou no salão." acao={() => { setMesaId(null); setVista('mesas'); }} rotulo="Escolher outra" />;
  else if (vista === 'enviando') corpo = <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', paddingTop: 120, gap: 14 }}><Lemure tam={84} /><Txt t={17} peso="x">Enviando à cozinha…</Txt></View>;
  else if (vista === 'ok') corpo = <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', paddingTop: 70, gap: 10 }}>
    {enviado?.fila ? <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.warnBg, alignItems: 'center', justifyContent: 'center' }}><WifiOff size={38} color={c.warnInk} /></View>
      : <Svg width={84} height={84} viewBox="0 0 52 52"><Circle cx={26} cy={26} r={24} fill={COR.ok} opacity={.16} /><Circle cx={26} cy={26} r={24} fill="none" stroke={COR.ok} strokeWidth={3} /><Path d="M15 27l8 8 14-17" fill="none" stroke={COR.ok} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>}
    <Txt t={20} peso="x" accessibilityRole="header" style={{ textAlign: 'center' }}>{enviado?.fila ? 'Sem internet · ficou na fila' : 'Pedido enviado'}</Txt>
    <Txt t={14} mu style={{ textAlign: 'center' }}>{plural(enviado?.n ?? 0, 'item', 'itens')} · Mesa {m.numero}{enviado?.segurou ? ' · principal sai depois' : ''}{enviado?.fila ? ' · vai quando a internet voltar' : ''}</Txt>
    <View style={{ width: '100%', gap: 10, marginTop: 18 }}><Botao alto={54} rotulo="Lançar mais" onPress={() => { setVista('montar'); setCat('inicio'); setQ(''); }} /><Botao alto={54} tipo="sec" rotulo="Pronto" onPress={fechar} /></View>
  </View>;
  else if (!aberta(m)) corpo = null;
  else if (vista === 'rev') {
    corpo = porAlvo(cart, mesa).map(x => <View key={x.alvo} style={{ borderRadius: 18, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln, padding: 10, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36 }}>{x.alvo === MESA ? <UtensilsCrossed size={18} color={c.mu} /> : <Avatar nome={nomeDe(x.alvo)} tam={28} />}<Txt t={15} peso="x" style={{ flex: 1 }}>{nomeDe(x.alvo)}</Txt><Txt t={14} mu>{moeda(total(x.linhas, preco))}</Txt></View>
      {x.linhas.map(l => { const p = produto(l.produtoId), txt = textoObs(l); return <View key={l.k} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: c.ln }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Mudar ${p?.nome ?? 'item'}`} onPress={() => p && setFolha({ p, linha: l })} style={{ flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Txt t={14.5} peso="x">{l.qtd}× {p?.nome ?? 'Saiu do cardápio'}</Txt>{!!txt && <Txt t={12.5} mu>{txt}</Txt>}{!!l.alergia && <Txt t={12.5} peso="x" cor={c.badInk}>Alergia: {l.alergia}</Txt>}{l.alvo !== MESA && !contaDaPessoa(mesa, l.alvo) && <Txt t={12} mu>Vai na conta da mesa</Txt>}</View><Txt t={14}>{moeda(l.qtd * preco(l))}</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Tirar ${p?.nome ?? 'item'}`} onPress={() => { vibrar(); const novo = cart.filter(y => y.k !== l.k); setCart(novo); if (!novo.length) setVista('montar'); }} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><X size={17} color={c.mu} /></Pressable>
      </View>; })}
    </View>);
    barra = <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt t={14} mu>{plural(n, 'item', 'itens')}</Txt><Txt t={17} peso="x">{moeda(tot)}</Txt></View>
      {card && temEtapas(cart, card) && <Botao alto={52} tipo="sec" icone={Clock} rotulo="Entrada agora, principal depois" onPress={() => void mandar(true, montarItens(cart, mesa, card?.produtos ?? []), false)} />}
      <Botao alto={56} icone={Send} rotulo="Mandar tudo agora" onPress={() => void mandar(false, montarItens(cart, mesa, card?.produtos ?? []), false)} />
    </View>;
  } else if (vista === 'rod') {
    const nr = rod.reduce((s, l) => s + l.qtd, 0);
    corpo = <><Txt t={13.5} mu>As bebidas da última rodada, por pessoa. Tire quem não vai querer.</Txt>
      {rod.map((l, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66, padding: 9, borderRadius: 16, backgroundColor: c.sf, opacity: l.qtd ? 1 : .5 }}>
        <Foto uri={l.foto} nome={l.nome} tam={46} /><View style={{ flex: 1, minWidth: 0 }}><Txt t={14.5} peso="x">{l.nome}</Txt><Txt t={12.5} mu>{[l.quem, l.obs].filter(Boolean).join(' · ')}</Txt>{!!l.alergia && <Txt t={12.5} peso="x" cor={c.badInk}>Alergia: {l.alergia}</Txt>}</View>
        <Passo nome={l.nome} qtd={l.qtd} min={0} onMudar={x => { vibrar(); setRod(rod.map((y, k) => (k === i ? { ...y, qtd: x } : y))); }} />
      </View>)}</>;
    barra = <Botao alto={56} icone={Send} desligado={!nr} rotulo={nr ? `Pedir agora · ${moeda(rod.reduce((s, l) => s + l.qtd * l.preco, 0))}` : 'Pedir agora'} onPress={() => void mandar(false, rod.filter(l => l.qtd > 0).map(l => ({ produtoId: l.produtoId, qtd: l.qtd, ...(l.obs ? { obs: l.obs } : {}), ...(l.alergia ? { alergia: l.alergia } : {}), ...(l.comandaIds.length ? { comandaIds: l.comandaIds } : {}), ...(l.adicionalIds.length ? { adicionalIds: l.adicionalIds } : {}) })), true)} />;
  } else if (!card) corpo = d.erroCardapio ? <Vazio titulo={d.erroCardapio.codigo === 'REDE' ? 'Sem conexão' : 'O cardápio não abriu'} texto={d.erroCardapio.codigo === 'REDE' ? 'Este aparelho ainda não guardou o cardápio. Precisa de internet uma vez.' : d.erroCardapio.message} acao={() => void lerCardapio()} />
    : <View accessibilityRole="progressbar" accessibilityLabel="Abrindo o cardápio" style={{ gap: 10 }}><Skel h={66} r={16} /><Skel h={66} r={16} /><Skel h={66} r={16} /><SkeletonLines lines={2} /></View>;
  else {
    const achados = buscar(card.produtos, q), procurando = q.trim().length >= 2;
    if (procurando) corpo = achados.length ? achados.map(p => linhaProduto(p, card.categorias.find(x => x.id === p.categoriaId)?.nome)) : <Vazio titulo={`Nada com “${q.trim()}”`} texto="Tente outras letras." tam={52} />;
    else if (cat === 'inicio') {
      const ja = jaPediram(mesa, card), top = maisPedidos(card.produtos);
      corpo = !card.produtos.length ? <Vazio titulo="Cardápio vazio" texto="Os produtos são cadastrados no painel, em Cardápio." tam={52} /> : <>
        {ja.length > 0 && <><Secao titulo="Desta mesa já pediram" /><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -14 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>{ja.map(p => { const k = naLinha(p.id); return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Adicionar ${p.nome}`} disabled={p.acabou} onPress={() => mais(p)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingLeft: 7, paddingRight: 12, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1.5, borderColor: k ? c.ac : 'transparent', opacity: p.acabou ? .5 : pressed ? .7 : 1 })}><Foto uri={p.foto} nome={p.nome} tam={34} /><Txt t={13.5} peso="x">{p.nome}</Txt>{k ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.ac, alignItems: 'center', justifyContent: 'center' }}><Txt t={12} peso="x" cor={c.onAc}>{k}</Txt></View> : <Plus size={15} color={c.acInk} />}</Pressable>; })}</ScrollView></>}
        {top.length > 0 && <><Secao titulo="Mais pedidos agora" />{top.map(p => linhaProduto(p, `${p.pedidosHoje} ${p.pedidosHoje === 1 ? 'pedido hoje' : 'pedidos hoje'}`))}</>}
        <Secao titulo="Escolha uma categoria" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{card.categorias.map(x => <Pressable key={x.id} accessibilityRole="button" onPress={() => { vibrar(); setCat(x.id); rolagem.current?.scrollTo({ y: 0, animated: false }); }} style={({ pressed }) => ({ width: '48%', minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: c.sf, opacity: pressed ? .7 : 1 })}>{fotoCat(x, 42)}<Txt t={14} peso="x" style={{ flex: 1 }}>{x.nome}</Txt></Pressable>)}</View>
      </>;
    } else { const l = card.produtos.filter(p => p.categoriaId === cat); corpo = l.length ? l.map(p => linhaProduto(p)) : <Vazio titulo="Nada nesta categoria" texto="Escolha outra." tam={52} />; }
    if (n) barra = <Pressable accessibilityRole="button" accessibilityLabel={`Revisar pedido, ${plural(n, 'item', 'itens')}, ${moeda(tot)}`} onPress={() => { vibrar(); setErroEnvio(null); setVista('rev'); }} style={({ pressed }) => ({ minHeight: 58, borderRadius: 18, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.ac, opacity: pressed ? .85 : 1 })}>
      <View style={{ minWidth: 30, height: 30, borderRadius: 15, paddingHorizontal: 8, backgroundColor: 'rgba(0,0,0,.18)', alignItems: 'center', justifyContent: 'center' }}><Txt t={15} peso="x" cor={c.onAc}>{n}</Txt></View><Txt t={16} peso="x" cor={c.onAc} style={{ flex: 1 }}>Revisar pedido</Txt><Txt t={16} peso="x" cor={c.onAc}>{moeda(tot)}</Txt><ArrowRight size={18} color={c.onAc} />
    </Pressable>;
  }

  const montando = !estado && vista === 'montar' && !!m && aberta(m);
  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <SemInternet />
    <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 14, minHeight: 60 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={vista === 'rev' || vista === 'rod' ? 'Voltar' : 'Fechar'} disabled={vista === 'enviando'} onPress={voltar} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: vista === 'enviando' ? .3 : 1 }}>{vista === 'rev' || vista === 'rod' ? <ChevronLeft size={24} color={c.ink} /> : <X size={22} color={c.ink} />}</Pressable>
        <View style={{ flex: 1, minWidth: 0 }}><Txt t={19} peso="x" accessibilityRole="header">{titulo}</Txt><Txt t={12.5} mu numberOfLines={1}>{sub}</Txt></View>
        {montando && rodadaDaMesa.length > 0 && <Botao alto={46} tipo="sec" icone={Repeat} rotulo="Mais uma rodada" onPress={abrirRodada} style={{ paddingHorizontal: 12, borderRadius: 23 }} />}
      </View>
      {montando && <>
        {Pessoas()}
        {nova !== null && <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 6 }}><View style={{ flex: 1 }}><Campo rotulo="Nome da pessoa" dica="Nome (opcional)" foco max={80} valor={nova} onMudar={setNova} onEnter={() => void porPessoa()} /></View><Botao rotulo="Pôr" carregando={pondo} onPress={() => void porPessoa()} /></View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginTop: 2, paddingHorizontal: 12, minHeight: 48, borderRadius: 14, backgroundColor: c.sf, borderWidth: 1, borderColor: c.ln }}>
          <Search size={18} color={c.mu} />
          <TextInput accessibilityLabel="Buscar prato ou bebida" value={q} onChangeText={setQ} placeholder="Buscar prato ou bebida" placeholderTextColor={c.mu} autoComplete="off" autoCorrect={false} returnKeyType="search" style={[{ flex: 1, minHeight: 46, fontFamily: F.n, fontSize: 16, color: c.ink }, { outlineWidth: 0 } as object]} />
          {!!q && <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setQ('')} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={16} color={c.mu} /></Pressable>}
        </View>
        {card && q.trim().length < 2 && <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 8 }}>
          {[null, ...card.categorias].map(x => { const id = x?.id ?? 'inicio', on = cat === id; return <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { vibrar(); setCat(id); rolagem.current?.scrollTo({ y: 0, animated: false }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingLeft: 7, paddingRight: 13, borderRadius: 22, backgroundColor: on ? c.acBg : 'transparent' }}>
            {x ? fotoCat(x, 28) : <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.ac, alignItems: 'center', justifyContent: 'center' }}><Star size={15} color={c.onAc} /></View>}<Txt t={14} peso="x" cor={on ? c.acInk : c.mu}>{x?.nome ?? 'Início'}</Txt>
          </Pressable>; })}
        </ScrollView>}
      </>}
      <ScrollView ref={rolagem} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 30, gap: 8 }}>
        {!!erroEnvio && <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: c.badBg }}><X size={16} color={c.badInk} /><Txt t={13.5} cor={c.badInk} style={{ flex: 1 }}>{erroEnvio}</Txt></View>}
        {corpo}
      </ScrollView>
      {barra && <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 14), borderTopWidth: 1, borderTopColor: c.ln, backgroundColor: c.bg }}>{barra}</View>}
    </View>
    {focada && m && !aberta(m) && vista !== 'ok' && vista !== 'enviando' && (m.status === 'livre' || m.status === 'reservada' ? <ChegouCliente mesaId={m.mesaId} onFechar={fechar} /> : <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 120 }}><Vazio titulo={`Mesa ${m.numero} não está aberta`} texto={`${NOME_STATUS[m.status]}.`} acao={() => { setMesaId(null); setVista('mesas'); }} rotulo="Escolher outra mesa" /></View>)}
    {folha && card && <FolhaPrato key={folha.linha?.k ?? folha.p.id} produto={folha.p} cardapio={card} mesa={mesa} editando={!!folha.linha} onFechar={() => setFolha(null)} onSugerir={(p, a) => por(p, a)}
      inicial={folha.linha ? ((({ k: _k, ...x }) => x)(folha.linha) as Edicao) : { produtoId: folha.p.id, qtd: 1, obs: [], outra: '', opcoes: {}, alergia: alergiaDe(mesa, alvo), alvo }}
      onOk={e => { vibrar(); const l = folha.linha; setCart(l ? cart.map(x => (x.k === l.k ? { ...e, k: l.k } : x)) : adicionar(cart, e, true)); setFolha(null); }} />}
  </View>;
}
