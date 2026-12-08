// Estado do app do garçom: lê tudo junto, ouve o tempo real, guarda o que foi feito sem internet, avisa e desfaz.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEquipe } from '../equipe/EquipeContext';
import { Ajustes, AJUSTES_PADRAO, carregarAjustes, esquecerAparelho, gravarAjustes, pedirPermissao, registrarAparelho, SituacaoAvisos, vibrar, VIBRACAO } from './avisos';
import { ApiGarcom, criarApi, ErroGarcom } from './api';
import { AcaoNaFila, comPrazo, enfileirar, enviarFila, lerFila, novaChave, Resposta, ResultadoFila, tentaDeNovo } from './fila';
import { acaoDe, avisoDe, Contagem, contar, Grupo, novidades, oQue, primeiro, Tarefa, tarefas, Vistos } from './regras';
import { ligarTempoReal } from './tempoReal';
import type { Comando, Planta, Ponto, Retrato } from './tipos';

export const DESFAZER_MS = 3000;
export const ADIAR_MIN = 2;
const POLLING_MS = 15000, POLLING_COM_HUB_MS = 60000;

export type Aviso = { id: number; texto: string; tom: 'ok' | 'info' | 'aviso' | 'ruim'; acao?: { rotulo: string; fn: () => void }; ms: number };
export type Faixa = { id: number; titulo: string; texto?: string; cor: string; icone: 'prato' | 'sino' | 'pedidos' | 'conta' | 'check'; rotulo?: string; fn?: () => void };
export type FeitoOuNao = 'feito' | 'fila' | 'desfeito' | 'erro';
/** P13: o que o servidor respondeu a um comando mandado na hora. */
export type Envio = { r: 'feito'; dados: Record<string, unknown> } | { r: 'fila' } | { r: 'gerente' } | { r: 'erro'; codigo: string; mensagem: string };
/** Depois disso a tela não espera mais: o comando vai para a fila com a mesma chave. */
const ESPERA_MS = 8000;

type Valor = {
  retrato: Retrato | null; planta: Planta | null; erro: ErroGarcom | null; online: boolean; agora: number;
  tarefas: Tarefa[]; contagem: Contagem; filtro: Grupo | null; filtrar: (g: Grupo | null) => void;
  recarregar: () => Promise<void>; lerPlanta: () => Promise<void>;
  /** Manda um comando. Com desfazer, espera 3 s; sem internet, vai para a fila. */
  fazer: (c: Comando, o: { mensagem: string; tarefaId?: string; semDesfazer?: boolean; calado?: boolean }) => Promise<FeitoOuNao>;
  fazerVarios: (l: { comando: Comando; tarefaId: string; rotulo: string }[], mensagem: string) => Promise<FeitoOuNao>;
  /** P13: manda na hora e devolve a resposta, sem aviso. Sem internet vai para a fila (menos com `semFila`). */
  enviar: (c: Comando, o: { rotulo: string; semFila?: boolean }) => Promise<Envio>;
  /** P13: leitura das rotas do garçom e guardado no aparelho desta conta e loja. */
  ler: <T>(caminho: string) => Promise<T>; guardar: (nome: string, valor: unknown) => void; guardado: <T>(nome: string) => Promise<T | null>;
  mostrarFaixa: (f: Omit<Faixa, 'id'>) => void;
  bater: (acao: 'entrar' | 'pausar' | 'voltar' | 'sair', corpo?: Record<string, unknown>) => Promise<{ ok: true; dados: unknown } | { ok: false; erro: string }>;
  adiar: (t: Tarefa) => void; voltarAdiada: (id: string) => void;
  aviso: Aviso | null; avisar: (texto: string, tom?: Aviso['tom'], acao?: Aviso['acao'], ms?: number) => void; fecharAviso: () => void;
  faixa: Faixa | null; fecharFaixa: () => void;
  novas: ReadonlySet<string>; feitosFila: ResultadoFila[] | null; fecharFeitosFila: () => void; fila: AcaoNaFila[]; enviarAgora: () => Promise<void>;
  ajustes: Ajustes; ajustar: (a: Partial<Ajustes>) => void;
  avisosLigados: SituacaoAvisos | null; ligarAvisos: () => Promise<void>;
  registroAvisos: { id: number; quando: number; texto: string }[]; vistoAte: number; verAvisos: () => void;
  mesaAberta: string | null; abrirMesa: (id: string | null) => void;
  /** Resumo em papel depois de fechar o ponto (a aba Eu já saiu da tela). */
  fimDoTurno: { ponto: Ponto; feitos: Retrato['resumo']['feitos'] } | null; encerrarTurno: () => Promise<boolean>; fecharFim: () => void;
  sair: () => Promise<void>;
};
const Contexto = createContext<Valor | null>(null);
const chaveLoja = (loja: string, conta: string, o: string) => `zippygo.garcom.${o}.${loja}.${conta}`;
let seq = 0;

export function GarcomProvider({ children }: { children: React.ReactNode }) {
  const equipe = useEquipe(), router = useRouter();
  const sessao = equipe.garcom!, lojaId = sessao.loja.id, contaId = sessao.conta.id;
  const sessaoRef = useRef(sessao); sessaoRef.current = sessao;
  const tokensRef = useRef(sessao.tokens); tokensRef.current = sessao.tokens;
  const [retrato, setRetrato] = useState<Retrato | null>(null);
  const [planta, setPlanta] = useState<Planta | null>(null);
  const [erro, setErro] = useState<ErroGarcom | null>(null);
  const [online, setOnline] = useState(true);
  const [tique, setTique] = useState(0);
  const [escondidas, setEscondidas] = useState<ReadonlySet<string>>(new Set());
  const [adiadas, setAdiadas] = useState<Record<string, number>>({});
  const [filtro, setFiltro] = useState<Grupo | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [faixa, setFaixa] = useState<Faixa | null>(null);
  const [novas, setNovas] = useState<ReadonlySet<string>>(new Set());
  const [fila, setFila] = useState<AcaoNaFila[]>([]);
  const [feitosFila, setFeitosFila] = useState<ResultadoFila[] | null>(null);
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_PADRAO);
  const [avisosLigados, setAvisosLigados] = useState<SituacaoAvisos | null>(null);
  const [registroAvisos, setRegistro] = useState<Valor['registroAvisos']>([]);
  const [vistoAte, setVistoAte] = useState(0);
  const [mesaAberta, setMesaAberta] = useState<string | null>(null);
  const [hub, setHub] = useState(false);
  const [fimDoTurno, setFim] = useState<Valor['fimDoTurno']>(null);
  const retratoRef = useRef<Retrato | null>(null), filaRef = useRef<AcaoNaFila[]>([]), ajustesRef = useRef(ajustes), vivo = useRef(true);
  ajustesRef.current = ajustes;

  const equipeRef = useRef(equipe); equipeRef.current = equipe;
  const api: ApiGarcom = useMemo(() => criarApi({
    tokens: () => tokensRef.current, lojaId: () => sessaoRef.current.loja.id,
    guardar: async t => { tokensRef.current = t; await equipeRef.current.guardarTokensGarcom(t); },
    encerrou: () => { if (!tokensRef.current) return; tokensRef.current = null; void equipeRef.current.sairGarcom().then(() => router.replace('/(auth)/login')); },
  }), [router]);

  const avisar = useCallback<Valor['avisar']>((texto, tom = 'ok', acao, ms = 3200) => setAviso({ id: ++seq, texto, tom, acao, ms }), []);
  const fecharAviso = useCallback(() => setAviso(null), []);
  const fecharFaixa = useCallback(() => setFaixa(null), []);

  /* ---------- leitura ---------- */
  const lendo = useRef<Promise<void> | null>(null), denovo = useRef(false);
  const recarregar = useCallback((): Promise<void> => {
    if (lendo.current) { denovo.current = true; return lendo.current; }
    const p = (async () => {
      do {
        denovo.current = false;
        try {
          const r = await api.retrato();
          if (!vivo.current) return;
          retratoRef.current = r; setRetrato(r); setErro(null); setOnline(true);
          void AsyncStorage.setItem(chaveLoja(lojaId, contaId, 'retrato'), JSON.stringify(r)).catch(() => {});
        } catch (e) {
          if (!vivo.current) return;
          const g = e instanceof ErroGarcom ? e : new ErroGarcom('DESCONHECIDO', 'Não foi possível carregar.');
          if (g.codigo === 'REDE') setOnline(false);
          setErro(g);
        }
      } while (denovo.current && vivo.current);
    })().finally(() => { lendo.current = null; });
    lendo.current = p;
    return p;
  }, [api, lojaId, contaId]);

  const lerPlanta = useCallback(async () => {
    try { const p = await api.planta(); if (vivo.current) { setPlanta(p ?? null); void AsyncStorage.setItem(chaveLoja(lojaId, contaId, 'planta'), JSON.stringify(p ?? null)).catch(() => {}); } }
    catch { /* fica a última planta lida */ }
  }, [api, lojaId, contaId]);

  useEffect(() => {
    vivo.current = true;
    void (async () => {
      const [r, p, f, a, ad] = await Promise.all([...['retrato', 'planta', 'fila'].map(x => AsyncStorage.getItem(chaveLoja(lojaId, contaId, x)).catch(() => null)), carregarAjustes(), AsyncStorage.getItem(chaveLoja(lojaId, contaId, 'adiadas')).catch(() => null)] as const) as [string | null, string | null, string | null, Ajustes, string | null];
      if (!vivo.current) return;
      setAjustes(a); filaRef.current = lerFila(f); setFila(filaRef.current);
      try { if (ad) setAdiadas(JSON.parse(ad) as Record<string, number>); } catch { /* sem adiadas */ }
      try { if (p) setPlanta(atual => atual ?? JSON.parse(p) as Planta | null); } catch { /* relê */ }
      // O guardado só serve para abrir sem internet, e só se for de hoje.
      try { const g = r ? JSON.parse(r) as Retrato : null; if (g && Date.now() - g.lidoEm < 12 * 3600000) { retratoRef.current ??= g; setRetrato(atual => atual ?? g); } } catch { /* relê */ }
    })();
    void recarregar(); void lerPlanta();
    return () => { vivo.current = false; };
  }, [lojaId, contaId, recarregar, lerPlanta]);

  const lerDepois = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!tokensRef.current) return;
    const parar = ligarTempoReal({
      token: () => tokensRef.current?.accessToken ?? '', conectado: s => { if (vivo.current) setHub(s); },
      mudou: e => { if (lerDepois.current) clearTimeout(lerDepois.current); lerDepois.current = setTimeout(() => { void recarregar(); if (e === 'mesas.salao.mudou') void lerPlanta(); }, 180); },
    });
    return () => { parar(); if (lerDepois.current) clearTimeout(lerDepois.current); };
  }, [lojaId, recarregar, lerPlanta]);

  useEffect(() => {
    const id = setInterval(() => { if (AppState.currentState !== 'background') void recarregar(); }, hub && online ? POLLING_COM_HUB_MS : POLLING_MS);
    return () => clearInterval(id);
  }, [hub, online, recarregar]);
  useEffect(() => { const id = setInterval(() => setTique(t => t + 1), 10000); return () => clearInterval(id); }, []);

  /* ---------- mandar ---------- */
  const salvarFila = useCallback((f: AcaoNaFila[]) => { filaRef.current = f; setFila(f); void AsyncStorage.setItem(chaveLoja(lojaId, contaId, 'fila'), JSON.stringify(f)).catch(() => {}); }, [lojaId, contaId]);

  const mandar = useCallback(async (a: AcaoNaFila): Promise<Resposta> => {
    try { return { ok: true, dados: await api.comando(a.comando.familia, a.comando.rota, { chave: a.chave, ...a.comando.corpo }) ?? {} }; }
    catch (e) { const g = e as ErroGarcom; return { ok: false, codigo: g.codigo ?? 'DESCONHECIDO', mensagem: g.message }; }
  }, [api]);

  const despejando = useRef(false);
  const enviarAgora = useCallback(async () => {
    if (despejando.current || !filaRef.current.length) return;
    despejando.current = true;
    try {
      const { restante, feitos } = await enviarFila(filaRef.current, mandar);
      // o que entrou na fila enquanto enviava continua nela
      const enviados = new Set(feitos.map(f => f.acao.chave));
      salvarFila(filaRef.current.filter(f => !enviados.has(f.chave) || restante.some(r => r.chave === f.chave)));
      // o que esperava na fila volta a aparecer só se ainda for tarefa no servidor
      if (feitos.length && vivo.current) { setFeitosFila(feitos); await recarregar(); if (!filaRef.current.length) setEscondidas(new Set()); }
      if (restante.length) setOnline(false);
    } finally { despejando.current = false; }
  }, [mandar, salvarFila, recarregar]);
  useEffect(() => { if (online && fila.length) void enviarAgora(); }, [online, fila.length, enviarAgora]);

  const esconder = useCallback((ids: string[], on: boolean) => setEscondidas(s => { const n = new Set(s); ids.forEach(i => (on ? n.add(i) : n.delete(i))); return n; }), []);

  /** Manda de verdade; sem rede guarda na fila. Com a fila cheia, entra atrás dela para não passar na frente. */
  const executar = useCallback(async (comando: Comando, rotulo: string, calado?: boolean): Promise<FeitoOuNao> => {
    const a: AcaoNaFila = { chave: novaChave(), comando, rotulo, quando: Date.now() };
    const r: Resposta = filaRef.current.length ? { ok: false, codigo: 'REDE', mensagem: '' } : await mandar(a);
    if (r.ok) { await recarregar(); return 'feito'; }
    if (r.codigo === 'REDE') {
      salvarFila(enfileirar(filaRef.current, a));
      if (vivo.current) { setOnline(false); avisar('Sem conexão. Ficou na fila e vai quando a internet voltar.', 'aviso'); }
      return 'fila';
    }
    if (r.codigo === 'AGUARDANDO_GERENTE') { avisar('Pedido enviado ao gerente. Você será avisado.', 'info'); await recarregar(); return 'feito'; }
    if (!calado) avisar(r.mensagem || 'Não foi possível concluir.', r.codigo === 'JA_FEITO' ? 'info' : 'ruim', undefined, 4200);
    await recarregar();
    return 'erro';
  }, [mandar, recarregar, salvarFila, avisar]);

  const onlineRef = useRef(online); onlineRef.current = online;
  const enviar = useCallback<Valor['enviar']>(async (comando, o) => {
    vibrar();
    const a: AcaoNaFila = { chave: novaChave(), comando, rotulo: o.rotulo, quando: Date.now() };
    const espera = !o.semFila && (filaRef.current.length > 0 || !onlineRef.current);
    const r: Resposta = espera ? { ok: false, codigo: 'REDE', mensagem: '' } : await (o.semFila ? mandar(a) : comPrazo(mandar(a), ESPERA_MS));
    if (r.ok) { await recarregar(); return { r: 'feito', dados: r.dados ?? {} }; }
    if (tentaDeNovo(r.codigo) && !o.semFila) {
      salvarFila(enfileirar(filaRef.current, a));
      if (vivo.current) setOnline(false);
      // a rede pode já ter voltado: confere sem esperar os 15 s
      if (espera) void recarregar();
      return { r: 'fila' };
    }
    if (r.codigo === 'AGUARDANDO_GERENTE') { await recarregar(); return { r: 'gerente' }; }
    if (r.codigo !== 'REDE') await recarregar();
    return { r: 'erro', codigo: r.codigo, mensagem: r.mensagem || 'Não foi possível concluir.' };
  }, [mandar, recarregar, salvarFila]);
  const ler = useCallback(<T,>(caminho: string) => api.chamar<T>('GET', caminho), [api]);
  const guardar = useCallback((nome: string, valor: unknown) => { void AsyncStorage.setItem(chaveLoja(lojaId, contaId, nome), JSON.stringify(valor)).catch(() => {}); }, [lojaId, contaId]);
  const guardado = useCallback(async <T,>(nome: string): Promise<T | null> => {
    try { const v = await AsyncStorage.getItem(chaveLoja(lojaId, contaId, nome)); return v ? JSON.parse(v) as T : null; } catch { return null; }
  }, [lojaId, contaId]);
  const mostrarFaixa = useCallback<Valor['mostrarFaixa']>(f => { vibrar([40, 50, 40]); setFaixa({ ...f, id: ++seq }); }, []);

  /** O que espera o "Desfazer": fechar o app antes dos 3 s manda na hora, para não se perder. */
  const pendentes = useRef(new Map<number, () => void>());
  const comDesfazer = useCallback((ids: string[], mensagem: string, rodar: () => Promise<FeitoOuNao>) => new Promise<FeitoOuNao>(res => {
    const id = ++seq; let pronto = false;
    esconder(ids, true);
    const ir = () => {
      if (pronto) return; pronto = true; clearTimeout(tm); pendentes.current.delete(id);
      void rodar().then(r => { if (r !== 'fila') esconder(ids, false); res(r); });
    };
    const tm = setTimeout(ir, DESFAZER_MS);
    pendentes.current.set(id, ir);
    avisar(mensagem, 'info', { rotulo: 'Desfazer', fn: () => {
      if (pronto) return; pronto = true; clearTimeout(tm); pendentes.current.delete(id);
      esconder(ids, false); avisar('Desfeito. Nada foi enviado.'); res('desfeito');
    } }, DESFAZER_MS - 100);
  }), [avisar, esconder]);

  const fazer = useCallback<Valor['fazer']>(async (c, o) => {
    vibrar();
    if (!o.semDesfazer) return comDesfazer(o.tarefaId ? [o.tarefaId] : [], o.mensagem, () => executar(c, o.mensagem, o.calado));
    const r = await executar(c, o.mensagem, o.calado);
    if (r === 'feito' && !o.calado) avisar(o.mensagem, 'info', undefined, 1800);
    return r;
  }, [comDesfazer, executar, avisar]);

  const fazerVarios = useCallback<Valor['fazerVarios']>((l, mensagem) => {
    vibrar();
    return comDesfazer(l.map(x => x.tarefaId), mensagem, async () => {
      let falhas = 0, naFila = false;
      for (const x of l) { const r = await executar(x.comando, x.rotulo, true); if (r === 'erro') falhas++; if (r === 'fila') naFila = true; }
      if (falhas) avisar(`${falhas} ${falhas === 1 ? 'não deu para fazer' : 'não deram para fazer'} (outra pessoa já fez).`, 'aviso');
      return naFila ? 'fila' : 'feito';
    });
  }, [comDesfazer, executar, avisar]);

  useEffect(() => {
    const aoMudar = AppState.addEventListener('change', s => {
      if (s === 'active') { void recarregar(); void enviarAgora(); }
      else pendentes.current.forEach(ir => ir());
    });
    const voltou = () => { void recarregar(); void enviarAgora(); }, caiu = () => setOnline(false);
    if (Platform.OS === 'web' && typeof window !== 'undefined') { window.addEventListener('online', voltou); window.addEventListener('offline', caiu); }
    return () => { aoMudar.remove(); if (Platform.OS === 'web' && typeof window !== 'undefined') { window.removeEventListener('online', voltou); window.removeEventListener('offline', caiu); } };
  }, [recarregar, enviarAgora]);

  const bater = useCallback<Valor['bater']>(async (acao, corpo = {}) => {
    try {
      const dados = await api.ponto(acao, { chave: novaChave(), ...corpo });
      await recarregar();
      return { ok: true, dados };
    } catch (e) {
      const g = e as ErroGarcom;
      // Já estava aberto (outro celular, gerente): segue a vida com o que o servidor tem.
      if (g.codigo === 'JA_FEITO' && acao === 'entrar') { await recarregar(); return { ok: true, dados: null }; }
      return { ok: false, erro: g.message };
    }
  }, [api, recarregar]);

  const encerrarTurno = useCallback(async () => {
    const antes = retratoRef.current, aberto = antes?.ponto?.aberto, x = await bater('sair');
    if (!x.ok) { avisar(x.erro, 'ruim'); return false; }
    const ponto = (x.dados as { ponto?: Ponto } | null)?.ponto ?? aberto;
    if (ponto && antes) setFim({ ponto, feitos: antes.resumo.feitos });
    return true;
  }, [bater, avisar]);

  /* ---------- tarefas ---------- */
  const desvio = retrato ? Date.parse(retrato.resumo.agora) - retrato.lidoEm : 0;
  const agora = useMemo(() => Date.now() + (Number.isFinite(desvio) ? desvio : 0), [desvio, retrato, tique, adiadas, escondidas]);
  const ts = useMemo(() => (retrato ? tarefas(retrato, agora, adiadas, escondidas) : []), [retrato, agora, adiadas, escondidas]);
  const contagem = useMemo(() => contar(ts), [ts]);

  const guardarAdiadas = useCallback((m: Record<string, number>) => { setAdiadas(m); void AsyncStorage.setItem(chaveLoja(lojaId, contaId, 'adiadas'), JSON.stringify(m)).catch(() => {}); }, [lojaId, contaId]);
  const voltarAdiada = useCallback((id: string) => { const m = { ...adiadas }; delete m[id]; guardarAdiadas(m); }, [adiadas, guardarAdiadas]);
  const adiar = useCallback((t: Tarefa) => {
    const m = { ...adiadas, [t.id]: agora + ADIAR_MIN * 60000 };
    guardarAdiadas(m);
    avisar(`Adiada por ${ADIAR_MIN} min. Volta sozinha.`, 'info', { rotulo: 'Desfazer', fn: () => { const x = { ...m }; delete x[t.id]; guardarAdiadas(x); } });
  }, [adiadas, agora, guardarAdiadas, avisar]);

  /* ---------- avisos: cada tarefa nova vibra do seu jeito e mostra a faixa, uma vez só ---------- */
  const abaRef = useRef('agora');
  const vistos = useRef<Vistos | null>(null), montadoEm = useRef(Date.now());
  const pontoAberto = retrato?.ponto?.aberto ?? null, pausa = pontoAberto?.estado === 'pausa';
  useEffect(() => {
    // o retrato guardado no aparelho não serve de comparação: o que já esperava não avisa ao abrir
    if (!retrato || !pontoAberto || retrato.lidoEm < montadoEm.current) { vistos.current = null; return; }
    const { novas: chegaram, vistos: v } = novidades(vistos.current, ts, pausa);
    // some enquanto espera o desfazer: continua "visto"
    escondidas.forEach(id => { if (vistos.current?.[id]) v[id] = 1; });
    vistos.current = v;
    if (!chegaram.length) return;
    setNovas(new Set(chegaram.map(t => t.id)));
    const relogio = setTimeout(() => setNovas(new Set()), 1100);
    setRegistro(r => [...chegaram.map(t => ({ id: ++seq, quando: agora, texto: `Mesa ${t.mesaNumero} · ${oQue(t)}` })), ...r].slice(0, 40));
    const t = chegaram[0], tipo = avisoDe(t);
    if (tipo && ajustesRef.current.vibracao[tipo]) vibrar(VIBRACAO[tipo].padrao);
    if (abaRef.current !== 'agora') setFaixa(faixaDe(t, {
      pegar: () => void fazer(acaoDe(t).comando!, { mensagem: acaoDe(t).mensagem!, semDesfazer: true }),
      atender: () => void fazer({ familia: 'sessoes', rota: 'caminho-chamado', corpo: { chamadoId: t.chamado?.id } }, { mensagem: `Você está indo na mesa ${t.mesaNumero}`, semDesfazer: true }),
      ver: () => setMesaAberta(t.mesaId),
    }));
    return () => clearTimeout(relogio);
  }, [ts]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!faixa) return; const id = setTimeout(() => setFaixa(null), 6500); return () => clearTimeout(id); }, [faixa]);
  useEffect(() => { if (!aviso) return; const id = setTimeout(() => setAviso(a => (a?.id === aviso.id ? null : a)), aviso.ms); return () => clearTimeout(id); }, [aviso]);

  /* ---------- push ---------- */
  const pessoaId = retrato?.resumo.pessoaId ?? null, temPonto = !!pontoAberto;
  useEffect(() => {
    if (!pessoaId || !temPonto) return;
    let ok = true;
    void registrarAparelho(api, pessoaId, ajustes).then(s => { if (ok) setAvisosLigados(s); }).catch(() => { if (ok) setAvisosLigados(null); });
    return () => { ok = false; };
  }, [api, pessoaId, temPonto, ajustes]);
  const ligarAvisos = useCallback(async () => {
    const s = await pedirPermissao();
    setAvisosLigados(s);
    if (s === 'ligado' && pessoaId) await registrarAparelho(api, pessoaId, ajustesRef.current).then(setAvisosLigados).catch(() => avisar('Não foi possível ligar os avisos agora.', 'ruim'));
  }, [api, pessoaId, avisar]);
  // Sair do modo Garçom (trocar de conta, de loja ou de modo): o aparelho para de receber avisos dele.
  useEffect(() => () => { void esquecerAparelho(api); }, [api]);
  // Tocar no aviso com a tela apagada: abre a mesa dele.
  useEffect(() => {
    const abrir = (dados: unknown) => {
      const d = dados as { modo?: string; mesaId?: string; pessoaId?: string } | null;
      if (d?.modo !== 'garcom' || (pessoaId && d.pessoaId && d.pessoaId !== pessoaId)) return false;
      router.navigate('/(garcom)/agora'); void recarregar();
      if (d.mesaId) setMesaAberta(d.mesaId);
      return true;
    };
    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.serviceWorker) return;
      const ouvir = (e: MessageEvent) => { if ((e.data as { type?: string } | null)?.type === 'garcom-notification') abrir((e.data as { data?: unknown }).data); };
      navigator.serviceWorker.addEventListener('message', ouvir);
      return () => navigator.serviceWorker.removeEventListener('message', ouvir);
    }
    const sub = Notifications.addNotificationResponseReceivedListener(r => { abrir(r.notification.request.content.data); });
    void Notifications.getLastNotificationResponseAsync().then(async r => { if (r && abrir(r.notification.request.content.data)) await Notifications.clearLastNotificationResponseAsync(); }).catch(() => {});
    return () => sub.remove();
  }, [pessoaId, recarregar, router]);
  const ajustar = useCallback((a: Partial<Ajustes>) => setAjustes(atual => { const n = { ...atual, ...a }; void gravarAjustes(n); return n; }), []);

  const sair = useCallback(async () => {
    pendentes.current.forEach(ir => ir());
    await esquecerAparelho(api);
    await AsyncStorage.removeItem(chaveLoja(lojaId, contaId, 'retrato')).catch(() => {});
    await equipeRef.current.sairGarcom();
    router.replace('/(auth)/login');
  }, [api, router, lojaId, contaId]);

  const valor: Valor = {
    retrato, planta, erro, online, agora, tarefas: ts, contagem, filtro, filtrar: setFiltro, recarregar, lerPlanta, fazer, fazerVarios, enviar, ler, guardar, guardado, mostrarFaixa, bater, adiar, voltarAdiada,
    aviso, avisar, fecharAviso, faixa, fecharFaixa, novas, feitosFila, fecharFeitosFila: () => setFeitosFila(null), fila, enviarAgora, ajustes, ajustar, avisosLigados, ligarAvisos,
    registroAvisos, vistoAte, verAvisos: () => setVistoAte(seq), mesaAberta, abrirMesa: setMesaAberta, fimDoTurno, encerrarTurno, fecharFim: () => setFim(null), sair,
  };
  return <Contexto.Provider value={valor}><AbaAtual.Provider value={abaRef}>{children}</AbaAtual.Provider></Contexto.Provider>;
}

const AbaAtual = createContext<React.MutableRefObject<string>>({ current: 'agora' });
/** A tela em foco diz quem é: em Agora o brilho basta, a faixa não aparece por cima. */
export function useAbaAtual(nome: string, focada: boolean) { const ref = useContext(AbaAtual); useEffect(() => { if (focada) ref.current = nome; }, [focada, nome, ref]); }

export function useGarcom(): Valor {
  const v = useContext(Contexto);
  if (!v) throw new Error('useGarcom precisa do GarcomProvider');
  return v;
}

function faixaDe(t: Tarefa, f: { pegar: () => void; atender: () => void; ver: () => void }): Faixa {
  const id = ++seq, n = t.mesaNumero;
  if (t.tipo === 'entregar' && !t.aCaminho) {
    const l = t.levar ?? [], nome = (l[0]?.nome ?? 'prato').toLowerCase();
    return { id, icone: 'prato', cor: '#12b76a', titulo: `Mesa ${n}: ${nome}${l.length > 1 ? ` e mais ${l.length - 1} prontos` : ' pronto'}`, rotulo: 'Peguei', fn: f.pegar };
  }
  if (t.tipo === 'chamado') return { id, icone: 'sino', cor: '#e5304f', titulo: `Mesa ${n} chamou`, texto: t.chamado?.motivo ?? undefined, rotulo: 'Atender', fn: f.atender };
  if (t.tipo === 'aprovar') { const q = primeiro(t.pedido?.itens.find(i => i.cliente)?.cliente), k = t.pedido?.itens.length ?? 0; return { id, icone: 'pedidos', cor: '#ff7a00', titulo: `Mesa ${n}: ${q ? `${q} pediu` : 'pedido novo'}`, texto: `${k} ${k === 1 ? 'item' : 'itens'} para aprovar`, rotulo: 'Ver pedido', fn: f.ver }; }
  if (t.tipo === 'conta') return { id, icone: 'conta', cor: '#f5b301', titulo: `Mesa ${n} pediu a conta`, rotulo: 'Ver mesa', fn: f.ver };
  return { id, icone: 'check', cor: '#ff7a00', titulo: `Mesa ${n}: ${oQue(t)}`, rotulo: 'Ver', fn: f.ver };
}
