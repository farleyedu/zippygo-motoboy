// Regras da entrada única: a conta decide se a pessoa trabalha como Motoboy, Garçom ou escolhe.
// Sem React e sem rede, para testar sozinho.

export type Modo = 'motoboy' | 'garcom';
export const MODOS: readonly Modo[] = ['motoboy', 'garcom'];
export const ROTULO_MODO: Record<Modo, string> = { motoboy: 'Motoboy', garcom: 'Garçom' };

/** Uma linha de GET /api/me/funcoes (CONTRATO-API §4 e REGISTRO P01). */
export type FuncaoLoja = {
  /** GUID da loja (o servidor manda texto; numero so em dados antigos). */
  estabelecimentoId: string;
  loja: string;
  funcoes: string[];
  pessoaId: string | null;
  foto: string | null;
  mesasContratado: boolean;
  mesasLigado: boolean;
};

/** Funções do salão: batem ponto. Gerente de salão entra no Garçom com poderes de gerente. */
const FUNCOES_SALAO = ['garcom', 'gerente_salao'];
/** Funções que abrem o modo Garçom. Dono e gerente da loja entram sem cadastro no salão. */
const FUNCOES_GARCOM = [...FUNCOES_SALAO, 'dono', 'gerente'];
const FUNCOES_GERENTE = ['gerente_salao', 'dono', 'gerente'];

function identificador(v: unknown): string | null {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v > 0 ? String(v) : null;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** Aceita a lista solta ou o envelope { success, data } do backend; descarta linhas sem loja. */
export function lerFuncoes(corpo: unknown): FuncaoLoja[] {
  const bruto = Array.isArray(corpo) ? corpo
    : corpo && typeof corpo === 'object' && Array.isArray((corpo as { data?: unknown }).data) ? (corpo as { data: unknown[] }).data
    : [];
  const lojas: FuncaoLoja[] = [];
  for (const item of bruto) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const id = identificador(r.estabelecimentoId);
    if (!id) continue;
    const funcoes = Array.isArray(r.funcoes) ? r.funcoes.filter((f): f is string => typeof f === 'string').map(f => f.trim().toLowerCase()) : [];
    lojas.push({
      estabelecimentoId: id,
      // O P01 manda 'nome'; o contrato chamava de 'loja'.
      loja: [r.loja, r.nome].find((n): n is string => typeof n === 'string' && !!n.trim())?.trim() ?? 'Loja',
      funcoes,
      pessoaId: identificador(r.pessoaId),
      foto: typeof r.foto === 'string' && r.foto ? r.foto : null,
      // Ausente = vale (o campo veio no P01; versões sem ele não bloqueiam ninguém).
      mesasContratado: r.mesasContratado !== false,
      mesasLigado: r.mesasLigado !== false,
    });
  }
  return lojas;
}

/** A loja abre o modo Garçom quando a pessoa tem a função e a loja tem Mesas contratado e ligado. */
export function lojaTemModo(loja: FuncaoLoja, modo: Modo): boolean {
  if (modo === 'motoboy') return loja.funcoes.includes('motoboy');
  return loja.mesasContratado && loja.mesasLigado && loja.funcoes.some(f => FUNCOES_GARCOM.includes(f));
}

export const ehGerenteDaLoja = (loja: FuncaoLoja) => loja.funcoes.some(f => FUNCOES_GERENTE.includes(f));
/** Dono ou gerente que não é do salão trabalha sem bater ponto. */
export const entraSemPonto = (loja: FuncaoLoja) => !loja.funcoes.some(f => FUNCOES_SALAO.includes(f));

export function modosDaConta(lojas: FuncaoLoja[]): Modo[] {
  return MODOS.filter(m => lojas.some(l => lojaTemModo(l, m)));
}

export function lojasDoModo(lojas: FuncaoLoja[], modo: Modo): FuncaoLoja[] {
  return lojas.filter(l => lojaTemModo(l, modo));
}

export type Entrada = { tipo: 'direto'; modo: Modo } | { tipo: 'escolher' };

/**
 * Uma função entra direto; duas usam a escolha lembrada ou perguntam.
 * Sem nenhuma função (motoboy novo, ainda sem vínculo) segue como motoboy: é o caminho de hoje,
 * que mostra "Encontre sua equipe".
 */
export function decidirEntrada(modos: Modo[], lembrado: Modo | null): Entrada {
  if (modos.length === 0) return { tipo: 'direto', modo: 'motoboy' };
  if (modos.length === 1) return { tipo: 'direto', modo: modos[0] };
  if (lembrado && modos.includes(lembrado)) return { tipo: 'direto', modo: lembrado };
  return { tipo: 'escolher' };
}

export function outroModo(modo: Modo): Modo {
  return modo === 'motoboy' ? 'garcom' : 'motoboy';
}

export function ehModo(v: unknown): v is Modo {
  return v === 'motoboy' || v === 'garcom';
}

/**
 * Teste sem o backend novo: EXPO_PUBLIC_EQUIPE_FUNCOES_SIMULADAS="motoboy,garcom" faz /me/funcoes
 * devolver uma loja com essas funções. Vazio = usa o servidor.
 */
export function funcoesSimuladas(valor: string | undefined, loja = 'Loja de teste'): FuncaoLoja[] | null {
  const funcoes = String(valor || '').split(',').map(f => f.trim().toLowerCase()).filter(Boolean);
  if (!funcoes.length) return null;
  return [{ estabelecimentoId: '1', loja, funcoes, pessoaId: null, foto: null, mesasContratado: true, mesasLigado: true }];
}
