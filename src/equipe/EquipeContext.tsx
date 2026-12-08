// Entrada única do app da equipe: login neutro, funções da conta, modo escolhido e sessão do garçom.
// O modo Motoboy continua usando o AuthContext de sempre (login 'motoboy', sessão única, turno).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { deleteSecureItem, getSecureItem, setSecureItem } from '../../utils/secureStorage';
import { buscarFuncoes, ContaEquipe, definirLoja, entrarEquipe, funcoesEmTeste, TokensEquipe } from './equipeApi';
import { decidirEntrada, ehGerenteDaLoja, ehModo, entraSemPonto, FuncaoLoja, lojasDoModo, Modo, modosDaConta } from './modos';
import { aplicarModoNosAvisos } from './avisosModo';

export type LojaGarcom = { id: string; nome: string; pessoaId: string | null; gerente?: boolean; semPonto?: boolean };
/** `lojas` = todas onde a conta atende mesas; a entrada do turno deixa trocar. */
export type SessaoGarcom = { conta: ContaEquipe; tokens: TokensEquipe | null; loja: LojaGarcom; lojas?: LojaGarcom[] };
/** Login conferido esperando o modo. A senha fica só na memória, para abrir o motoboy se ele for o escolhido. */
type Pendente = { email: string; senha: string; remember: boolean; conta: ContaEquipe; tokens: TokensEquipe | null; lojas: FuncaoLoja[]; modos: Modo[] };
export type Passo = Modo | 'escolher';

const K_MODO = 'zippygo.equipe.modo', K_GARCOM = 'zippygo.equipe.garcom', K_MODOS = 'zippygo.equipe.modos';
const kLembrar = (contaId: string) => `zippygo.equipe.lembrar.${contaId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

type Equipe = {
  carregando: boolean;
  modo: Modo | null;
  /** Funções da última conta que entrou: com as duas, "Eu" mostra a troca. */
  modos: Modo[];
  garcom: SessaoGarcom | null;
  pendente: Omit<Pendente, 'senha'> | null;
  entrar: (email: string, senha: string, remember: boolean, para?: Modo) => Promise<Passo | { erro: string }>;
  lembrar: (modo: Modo | null) => Promise<void>;
  abrirGarcom: () => Promise<{ ok: true } | { ok: false; erro: string }>;
  credenciaisMotoboy: () => { email: string; senha: string; remember: boolean } | null;
  confirmarMotoboy: () => Promise<void>;
  sairGarcom: () => Promise<void>;
  /** Guarda o token renovado sem mexer no resto da sessão. */
  guardarTokensGarcom: (tokens: TokensEquipe) => Promise<void>;
  /** Antes de bater o ponto: trabalhar em outra loja da mesma conta. */
  trocarLojaGarcom: (lojaId: string) => Promise<boolean>;
  esquecerPendente: () => void;
};

const Contexto = createContext<Equipe | null>(null);

export function EquipeProvider({ children }: { children: React.ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [modo, setModo] = useState<Modo | null>(null);
  const [modos, setModos] = useState<Modo[]>([]);
  const [garcom, setGarcom] = useState<SessaoGarcom | null>(null);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const garcomRef = useRef<SessaoGarcom | null>(null); garcomRef.current = garcom;
  // A ref muda na hora: quem chama entrar() e logo em seguida abre o modo lê a senha sem esperar o render.
  const pendenteRef = useRef<Pendente | null>(null);
  const definirPendente = useCallback((p: Pendente | null) => { pendenteRef.current = p; setPendente(p); }, []);

  useEffect(() => { let vivo = true; void (async () => {
    try {
      const [m, g, ms] = await Promise.all([getSecureItem(K_MODO), getSecureItem(K_GARCOM), getSecureItem(K_MODOS)]);
      if (!vivo) return;
      const sessao = g ? JSON.parse(g) as SessaoGarcom : null;
      const lista = ms ? (JSON.parse(ms) as unknown[]).filter(ehModo) : [];
      const atual = ehModo(m) && (m !== 'garcom' || sessao) ? m : null;
      setGarcom(atual === 'garcom' ? sessao : null); setModos(lista); setModo(atual);
      await aplicarModoNosAvisos(atual);
    } catch { /* guardado ilegível: começa do zero */ }
    finally { if (vivo) setCarregando(false); }
  })(); return () => { vivo = false; }; }, []);

  const gravarModo = useCallback(async (novo: Modo | null, lista?: Modo[]) => {
    setModo(novo);
    if (novo) await setSecureItem(K_MODO, novo); else await deleteSecureItem(K_MODO);
    if (lista) { setModos(lista); await setSecureItem(K_MODOS, JSON.stringify(lista)); }
    await aplicarModoNosAvisos(novo);
  }, []);

  const entrar = useCallback<Equipe['entrar']>(async (email, senha, remember, para) => {
    const login = await entrarEquipe(email, senha);
    const lojas = await buscarFuncoes(login.ok ? login.tokens.accessToken : null);
    // Servidor sem o login neutro ou sem /me/funcoes: segue o caminho do motoboy de hoje.
    if (!lojas) {
      definirPendente(null);
      if (para === 'garcom') return { erro: login.ok ? 'Não foi possível conferir as suas funções. Tente de novo.' : login.erro };
      setModos([]); return 'motoboy';
    }
    const conta: ContaEquipe = login.ok ? { ...login.conta, nome: login.conta.nome || email } : { id: email.toLowerCase(), nome: email, email };
    const lista = modosDaConta(lojas);
    if (para && !lista.includes(para)) return { erro: 'Esta conta não trabalha como ' + (para === 'garcom' ? 'garçom' : 'motoboy') + ' em nenhuma loja.' };
    // Sem token só acontece no teste com funções simuladas: o garçom abre sem falar com o servidor.
    const tokens = login.ok ? login.tokens : null;
    const lembrado = await getSecureItem(kLembrar(conta.id));
    const passo: Passo = para ?? (() => { const e = decidirEntrada(lista, ehModo(lembrado) ? lembrado : null); return e.tipo === 'direto' ? e.modo : 'escolher'; })();
    setModos(lista);
    definirPendente({ email, senha, remember, conta, tokens, lojas, modos: lista });
    // Na troca, a escolha lembrada acompanha o modo novo.
    if (para && ehModo(lembrado)) await setSecureItem(kLembrar(conta.id), para);
    return passo;
  }, []);

  const lembrar = useCallback(async (escolha: Modo | null) => {
    const p = pendenteRef.current; if (!p) return;
    if (escolha) await setSecureItem(kLembrar(p.conta.id), escolha); else await deleteSecureItem(kLembrar(p.conta.id));
  }, []);

  const abrirGarcom = useCallback<Equipe['abrirGarcom']>(async () => {
    const p = pendenteRef.current;
    if (!p) return { ok: false, erro: 'Entre de novo para continuar.' };
    // Mais de uma loja: abre a primeira e a tela de entrada deixa trocar antes de bater o ponto.
    const lojas = lojasDoModo(p.lojas, 'garcom'), loja = lojas[0];
    if (!loja) return { ok: false, erro: 'Esta conta não atende mesas em nenhuma loja.' };
    let tokens = p.tokens;
    if (tokens) {
      const definido = await definirLoja(tokens, loja.estabelecimentoId);
      if (!definido && !funcoesEmTeste) return { ok: false, erro: 'Não foi possível abrir as mesas de ' + loja.loja + '. Tente de novo.' };
      tokens = definido ?? tokens;
    }
    const paraSessao = (l: FuncaoLoja): LojaGarcom => ({ id: l.estabelecimentoId, nome: l.loja, pessoaId: l.pessoaId, gerente: ehGerenteDaLoja(l), semPonto: entraSemPonto(l) });
    const sessao: SessaoGarcom = { conta: p.conta, tokens, loja: paraSessao(loja), lojas: lojas.map(paraSessao) };
    await setSecureItem(K_GARCOM, JSON.stringify(sessao));
    setGarcom(sessao); definirPendente(null);
    await gravarModo('garcom', p.modos);
    return { ok: true };
  }, [gravarModo]);

  const credenciaisMotoboy = useCallback(() => {
    const p = pendenteRef.current;
    return p ? { email: p.email, senha: p.senha, remember: p.remember } : null;
  }, []);

  /** Depois do login de motoboy dar certo: o garçom (se havia) sai e os avisos passam a ser do motoboy. */
  const confirmarMotoboy = useCallback(async () => {
    const p = pendenteRef.current;
    definirPendente(null); setGarcom(null);
    await deleteSecureItem(K_GARCOM);
    await gravarModo('motoboy', p ? p.modos : undefined);
  }, [gravarModo]);

  const sairGarcom = useCallback(async () => {
    definirPendente(null); setGarcom(null);
    await deleteSecureItem(K_GARCOM);
    await gravarModo(null);
  }, [gravarModo]);

  const guardarTokensGarcom = useCallback(async (tokens: TokensEquipe) => {
    const atual = garcomRef.current; if (!atual) return;
    const nova = { ...atual, tokens };
    garcomRef.current = nova; setGarcom(nova);
    await setSecureItem(K_GARCOM, JSON.stringify(nova));
  }, []);

  const trocarLojaGarcom = useCallback(async (lojaId: string) => {
    const atual = garcomRef.current, loja = atual?.lojas?.find(l => l.id === lojaId);
    if (!atual || !loja) return false;
    const tokens = atual.tokens ? await definirLoja(atual.tokens, lojaId) : null;
    if (atual.tokens && !tokens) return false;
    const nova = { ...atual, tokens, loja };
    garcomRef.current = nova; setGarcom(nova);
    await setSecureItem(K_GARCOM, JSON.stringify(nova));
    return true;
  }, []);

  const esquecerPendente = useCallback(() => definirPendente(null), []);

  const valor = useMemo<Equipe>(() => ({
    carregando, modo, modos, garcom,
    pendente: pendente ? { email: pendente.email, remember: pendente.remember, conta: pendente.conta, tokens: pendente.tokens, lojas: pendente.lojas, modos: pendente.modos } : null,
    entrar, lembrar, abrirGarcom, credenciaisMotoboy, confirmarMotoboy, sairGarcom, guardarTokensGarcom, trocarLojaGarcom, esquecerPendente,
  }), [carregando, modo, modos, garcom, pendente, entrar, lembrar, abrirGarcom, credenciaisMotoboy, confirmarMotoboy, sairGarcom, guardarTokensGarcom, trocarLojaGarcom, esquecerPendente]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEquipe(): Equipe {
  const v = useContext(Contexto);
  if (!v) throw new Error('useEquipe precisa do EquipeProvider');
  return v;
}
