// Cliente das rotas do garçom: token, renovação (uma por vez) e erros com o código do contrato (§0.1).
import { API_CONFIG } from '../../config/apiConfig';
import { definirLoja, renovarTokens, type TokensEquipe } from '../equipe/equipeApi';
import type { Cozinha, MesaSalao, PedidosGarcom, Planta, PontoDia, Resumo, Retrato } from './tipos';

export class ErroGarcom extends Error {
  constructor(public readonly codigo: string, mensagem: string, public readonly extra: Record<string, unknown> = {}) { super(mensagem); this.name = 'ErroGarcom'; }
}

export type Portas = {
  tokens: () => TokensEquipe | null;
  lojaId: () => string;
  guardar: (t: TokensEquipe) => Promise<void>;
  /** o servidor recusou a renovação: volta para o login */
  encerrou: () => void;
};

type Corpo = { success?: boolean; data?: unknown; error?: string; message?: string; code?: string; details?: unknown };

export function criarApi(portas: Portas) {
  let renovando: Promise<TokensEquipe | null> | null = null;

  function renovar(): Promise<TokensEquipe | null> {
    renovando ??= (async () => {
      const atual = portas.tokens();
      if (!atual?.refreshToken) { portas.encerrou(); return null; }
      const novo = await renovarTokens(atual.refreshToken);
      if (novo === 'recusado') { portas.encerrou(); return null; }
      if (!novo) return null;
      // Guarda antes de escolher a loja: o refresh antigo já foi gasto.
      await portas.guardar(novo);
      const comLoja = await definirLoja(novo, portas.lojaId());
      if (comLoja) await portas.guardar(comLoja);
      return comLoja ?? novo;
    })().finally(() => { renovando = null; });
    return renovando;
  }

  async function uma(metodo: string, caminho: string, token: string, corpo?: unknown): Promise<{ status: number; corpo: Corpo }> {
    const controle = new AbortController(), timer = setTimeout(() => controle.abort(), API_CONFIG.OPERATIONAL_SYNC_TIMEOUT);
    try {
      const r = await fetch(API_CONFIG.BASE_URL + caminho, {
        method: metodo, signal: controle.signal, headers: { ...API_CONFIG.DEFAULT_HEADERS, Authorization: `Bearer ${token}` },
        ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
      });
      let c: Corpo = {};
      try { c = (await r.json()) as Corpo ?? {}; } catch { /* sem corpo */ }
      return { status: r.status, corpo: c };
    } catch { throw new ErroGarcom('REDE', 'Sem conexão. Confira a internet.'); }
    finally { clearTimeout(timer); }
  }

  async function chamar<T>(metodo: 'GET' | 'POST' | 'PUT', caminho: string, corpo?: unknown): Promise<T> {
    const t = portas.tokens();
    if (!t) throw new ErroGarcom('SEM_SESSAO', 'Entre de novo para continuar.');
    let r = await uma(metodo, caminho, t.accessToken, corpo);
    if (r.status === 401) {
      const atual = portas.tokens();
      // outra chamada pode ter renovado enquanto esta esperava
      const novo = atual && atual.accessToken !== t.accessToken ? atual : await renovar();
      if (!novo) throw portas.tokens() ? new ErroGarcom('REDE', 'Sem conexão. Confira a internet.') : new ErroGarcom('SEM_SESSAO', 'Entre de novo para continuar.');
      r = await uma(metodo, caminho, novo.accessToken, corpo);
    }
    if (r.status >= 200 && r.status < 300 && r.status !== 202 && r.corpo.success !== false) return r.corpo.data as T;
    if (r.status >= 500 || r.status === 408 || r.status === 429) throw new ErroGarcom('REDE', 'O servidor não respondeu. Tente de novo.');
    const extra = (r.corpo.details && typeof r.corpo.details === 'object' ? r.corpo.details : {}) as Record<string, unknown>;
    throw new ErroGarcom(r.corpo.code || `HTTP_${r.status}`, r.corpo.error || r.corpo.message || 'Não foi possível concluir.', extra);
  }

  return {
    chamar,
    /** Tudo que as telas leem, junto. Falhou uma, falhou a leitura: o retrato nunca fica pela metade. */
    async retrato(): Promise<Retrato> {
      const [ponto, salao, pedidos, cozinha, resumo] = await Promise.all([
        chamar<PontoDia>('GET', '/v2/equipe/ponto/hoje').catch((e: ErroGarcom) => { if (e.codigo === 'REDE' || e.codigo === 'SEM_SESSAO') throw e; return null; }),
        chamar<MesaSalao[]>('GET', '/v2/mesas/salao'), chamar<PedidosGarcom>('GET', '/v2/mesas/pedidos/garcom'),
        chamar<Cozinha>('GET', '/v2/mesas/cozinha/pedidos'), chamar<Resumo>('GET', '/v2/mesas/garcom/resumo'),
      ]);
      return { ponto, salao, pedidos, cozinha: cozinha.cartoes, resumo, lidoEm: Date.now() };
    },
    planta: () => chamar<Planta | null>('GET', '/v2/mesas/planta/app'),
    ponto: (acao: 'entrar' | 'pausar' | 'voltar' | 'sair', corpo: Record<string, unknown>) => chamar<unknown>('POST', `/v2/equipe/ponto/${acao}`, corpo),
    comando: (familia: string, rota: string, corpo: Record<string, unknown>) => chamar<Record<string, unknown>>('POST', `/v2/mesas/${familia}/${rota}`, corpo),
  };
}
export type ApiGarcom = ReturnType<typeof criarApi>;
