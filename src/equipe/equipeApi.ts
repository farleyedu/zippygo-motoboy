// Login neutro da equipe (clientApp 'equipe') e funções da conta. Não abre sessão de motoboy.
// Contrato: CONTRATO-API §6.1 e REGISTRO P01 (login sem loja → POST /auth/definir-estabelecimento).
import { API_CONFIG } from '../../config/apiConfig';
import { getClientInstanceId } from '../../services/mobileApi';
import { FuncaoLoja, funcoesSimuladas, lerFuncoes } from './modos';

export type ContaEquipe = { id: string; nome: string; email: string };
export type TokensEquipe = { accessToken: string; refreshToken: string | null };
export type LoginEquipe = { ok: true; conta: ContaEquipe; tokens: TokensEquipe } | { ok: false; erro: string };

const SIMULADAS = process.env.EXPO_PUBLIC_EQUIPE_FUNCOES_SIMULADAS;
export const funcoesEmTeste = !!funcoesSimuladas(SIMULADAS);

async function chamar(caminho: string, init: RequestInit & { token?: string }): Promise<{ status: number; corpo: unknown }> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), API_CONFIG.OPERATIONAL_SYNC_TIMEOUT);
  try {
    const { token, headers, ...resto } = init;
    const r = await fetch(`${API_CONFIG.BASE_URL}${caminho}`, {
      ...resto, signal: controle.signal,
      headers: { ...API_CONFIG.DEFAULT_HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(headers as Record<string, string> | undefined) },
    });
    let corpo: unknown = null;
    try { corpo = await r.json(); } catch { corpo = null; }
    return { status: r.status, corpo };
  } finally { clearTimeout(timer); }
}

function dados(corpo: unknown): Record<string, unknown> {
  if (!corpo || typeof corpo !== 'object') return {};
  const c = corpo as Record<string, unknown>;
  return c.data && typeof c.data === 'object' ? c.data as Record<string, unknown> : c;
}

export async function entrarEquipe(email: string, senha: string): Promise<LoginEquipe> {
  try {
    const { status, corpo } = await chamar(API_CONFIG.ENDPOINTS.LOGIN, {
      method: 'POST',
      body: JSON.stringify({ email, senha, clientApp: 'equipe', clientInstanceId: await getClientInstanceId() }),
    });
    const d = dados(corpo), user = (d.user && typeof d.user === 'object' ? d.user : {}) as Record<string, unknown>;
    if (status < 200 || status >= 300 || typeof d.accessToken !== 'string')
      return { ok: false, erro: typeof (corpo as { error?: unknown })?.error === 'string' ? (corpo as { error: string }).error : 'E-mail ou senha inválidos.' };
    return {
      ok: true,
      conta: { id: String(user.id ?? email), nome: typeof user.nome === 'string' ? user.nome : '', email },
      tokens: { accessToken: d.accessToken, refreshToken: typeof d.refreshToken === 'string' ? d.refreshToken : null },
    };
  } catch {
    return { ok: false, erro: 'Não foi possível entrar. Confira sua conexão e tente novamente.' };
  }
}

/** null = não deu para saber (servidor antigo, sem rede): quem chama segue o caminho do motoboy. */
export async function buscarFuncoes(token: string | null): Promise<FuncaoLoja[] | null> {
  const simuladas = funcoesSimuladas(SIMULADAS);
  if (simuladas) return simuladas;
  if (!token) return null;
  try {
    const { status, corpo } = await chamar('/me/funcoes', { method: 'GET', token });
    return status >= 200 && status < 300 ? lerFuncoes(corpo) : null;
  } catch { return null; }
}

/** Token novo com o refresh. 'recusado' = a sessão acabou; null = sem rede (tenta depois). */
export async function renovarTokens(refreshToken: string): Promise<TokensEquipe | 'recusado' | null> {
  try {
    const { status, corpo } = await chamar(API_CONFIG.ENDPOINTS.REFRESH_TOKEN, { method: 'POST', body: JSON.stringify({ refreshToken }) });
    if (status === 400 || status === 401) return 'recusado';
    const d = dados(corpo);
    if (status < 200 || status >= 300 || typeof d.accessToken !== 'string') return null;
    return { accessToken: d.accessToken, refreshToken: typeof d.refreshToken === 'string' ? d.refreshToken : refreshToken };
  } catch { return null; }
}

/** Escolhe a loja do turno. Devolve o token novo, ou o mesmo se o servidor não trocar. */
export async function definirLoja(tokens: TokensEquipe, estabelecimentoId: string): Promise<TokensEquipe | null> {
  try {
    const { status, corpo } = await chamar('/auth/definir-estabelecimento', {
      method: 'POST', token: tokens.accessToken, body: JSON.stringify({ estabelecimentoId }),
    });
    if (status < 200 || status >= 300) return null;
    const d = dados(corpo);
    return {
      accessToken: typeof d.accessToken === 'string' ? d.accessToken : tokens.accessToken,
      refreshToken: typeof d.refreshToken === 'string' ? d.refreshToken : tokens.refreshToken,
    };
  } catch { return null; }
}
