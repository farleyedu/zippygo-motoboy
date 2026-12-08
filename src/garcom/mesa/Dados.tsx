// Cardápio e mesas do garçom (P13): lê, guarda no aparelho (lançar funciona sem internet) e avisa quando o gerente responde.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ErroGarcom } from '../api';
import { useGarcom } from '../GarcomContext';
import type { Cardapio } from '../lancar/carrinho';
import { aberta, ehGerente, ehMinha, primeiro } from '../regras';
import { respostas } from './regras';
import type { Comanda, ItemMesa, MesaDetalhe, Pessoa } from './tipos';

type ResumoMesa = { mesaId: string; sessaoId: string | null; mesas: MesaDetalhe['mesas']; pessoas: Pessoa[]; comandas: Comanda[] };
type Valor = {
  cardapio: Cardapio | null; erroCardapio: ErroGarcom | null; lerCardapio: () => Promise<void>;
  mesa: (id: string) => MesaDetalhe | null; erroMesa: (id: string) => ErroGarcom | null; lerMesa: (id: string) => Promise<void>;
};
const Contexto = createContext<Valor | null>(null);
const VALE_MS = 12 * 3600000;

export function DadosProvider({ children }: { children: React.ReactNode }) {
  const g = useGarcom(), { ler, guardar, guardado } = g;
  const [cardapio, setCardapio] = useState<Cardapio | null>(null), [erroCardapio, setErroCardapio] = useState<ErroGarcom | null>(null);
  const [mesas, setMesas] = useState<Record<string, MesaDetalhe>>({}), [erros, setErros] = useState<Record<string, ErroGarcom>>({});
  const mesasRef = useRef(mesas); mesasRef.current = mesas;
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const erroDe = (e: unknown) => (e instanceof ErroGarcom ? e : new ErroGarcom('DESCONHECIDO', 'Não foi possível carregar.'));

  const lerCardapio = useCallback(async () => {
    try { const c = await ler<Cardapio>('/v2/mesas/garcom/cardapio'); if (!vivo.current) return; setCardapio(c); setErroCardapio(null); guardar('cardapio', c); }
    catch (e) { if (vivo.current) setErroCardapio(erroDe(e)); }
  }, [ler, guardar]);

  const lendo = useRef(new Map<string, Promise<void>>()), denovo = useRef(new Set<string>());
  const lerMesa = useCallback((id: string): Promise<void> => {
    // leitura que já estava no meio pode ter saído antes do comando: lê outra vez
    const ja = lendo.current.get(id); if (ja) { denovo.current.add(id); return ja; }
    const p = (async () => {
      do {
        denovo.current.delete(id);
        try {
          const [m, i] = await Promise.all([ler<ResumoMesa>(`/v2/mesas/sessoes/mesa/${id}`), ler<{ itens: ItemMesa[] }>(`/v2/mesas/garcom/mesa/${id}/itens`)]);
          if (!vivo.current) return;
          const d: MesaDetalhe = { mesaId: id, sessaoId: m.sessaoId, mesas: m.mesas, pessoas: m.pessoas, comandas: m.comandas, itens: i.itens, lidoEm: Date.now() };
          mesasRef.current = { ...mesasRef.current, [id]: d }; setMesas(mesasRef.current);
          setErros(e => { const n = { ...e }; delete n[id]; return n; });
          guardar('mesas', mesasRef.current);
        } catch (e) { if (vivo.current) setErros(x => ({ ...x, [id]: erroDe(e) })); }
      } while (denovo.current.has(id) && vivo.current);
    })().finally(() => { lendo.current.delete(id); });
    lendo.current.set(id, p);
    return p;
  }, [ler, guardar]);

  useEffect(() => {
    void guardado<Cardapio>('cardapio').then(c => { if (c && vivo.current) setCardapio(a => a ?? c); });
    void guardado<Record<string, MesaDetalhe>>('mesas').then(m => {
      if (!m || !vivo.current) return;
      const novas = Object.fromEntries(Object.entries(m).filter(([, d]) => Date.now() - d.lidoEm < VALE_MS));
      mesasRef.current = { ...novas, ...mesasRef.current }; setMesas(mesasRef.current);
    });
  }, [guardado]);
  const temPonto = !!g.retrato?.ponto?.aberto;
  useEffect(() => { if (temPonto) void lerCardapio(); }, [temPonto, lerCardapio]);

  // As minhas mesas abertas ficam lidas: abrir na hora e lançar por pessoa mesmo se a internet cair.
  const minhas = useMemo(() => {
    const r = g.retrato; if (!r || !temPonto) return '';
    const eu = r.resumo.pessoaId;
    return r.salao.filter(m => aberta(m) && !m.juntaCom && ehMinha(m, eu) && !(ehGerente(r) && m.garcomId !== eu)).map(m => `${m.mesaId}:${m.sessaoId}:${m.versao}`).join('|');
  }, [g.retrato, temPonto]);
  const lidas = useRef<Record<string, string>>({});
  useEffect(() => {
    if (!minhas || !g.online) return;
    let parar = false;
    void (async () => {
      for (const x of minhas.split('|')) {
        const id = x.split(':')[0];
        if (parar) return;
        if (lidas.current[id] === x && mesasRef.current[id]) continue;
        lidas.current[id] = x; await lerMesa(id);
      }
    })();
    return () => { parar = true; };
  }, [minhas, g.online, lerMesa]);

  // Resposta do gerente: vibra e mostra a faixa, uma vez.
  const vistos = useRef<Record<string, string> | null>(null), sols = g.retrato?.resumo.solicitacoes, lidoEm = g.retrato?.lidoEm ?? 0, montado = useRef(Date.now());
  useEffect(() => {
    if (!sols || lidoEm < montado.current) return;
    const { novas, vistos: v } = respostas(vistos.current, sols); vistos.current = v;
    const s = novas[0]; if (!s) return;
    const ok = s.estado === 'aprovada';
    g.mostrarFaixa({ icone: ok ? 'check' : 'sino', cor: ok ? '#12b76a' : '#e5304f', titulo: `${primeiro(s.respondidaPor) || 'O gerente'} ${ok ? 'aprovou' : 'não aprovou'}`, texto: s.detalhe ?? undefined, rotulo: 'Ok', fn: () => {} });
  }, [sols, lidoEm]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Guardado de uma sessão que já acabou não vale.
  const salao = g.retrato?.salao;
  const mesa = useCallback((id: string) => { const d = mesas[id], s = salao?.find(m => m.mesaId === id)?.sessaoId; return d && (!s || d.sessaoId === s) ? d : null; }, [mesas, salao]);
  const valor = useMemo<Valor>(() => ({ cardapio, erroCardapio, lerCardapio, mesa, erroMesa: id => erros[id] ?? null, lerMesa }), [cardapio, erroCardapio, lerCardapio, mesa, erros, lerMesa]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDados(): Valor {
  const v = useContext(Contexto);
  if (!v) throw new Error('useDados precisa do DadosProvider');
  return v;
}
