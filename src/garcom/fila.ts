// Fila sem internet: cada ação guarda a sua `chave`; reenviar a mesma chave nunca faz duas vezes (CONTRATO-API §0.2). Pura.
import type { Comando } from './tipos';

export type AcaoNaFila = { chave: string; comando: Comando; rotulo: string; quando: number };
export type Resposta = { ok: true; dados?: Record<string, unknown> } | { ok: false; codigo: string; mensagem: string };
export type ResultadoFila = { acao: AcaoNaFila; resposta: Resposta };

/** Sem rede ou servidor fora: continua na fila. Sessão vencida também: depois de entrar de novo, o pedido ainda vai. O resto foi recusado e sai. */
export const tentaDeNovo = (codigo: string) => codigo === 'REDE' || codigo === 'SEM_SESSAO';

/** Rede lenta: o garçom não espera parado. Passou do tempo, vira fila com a mesma chave (o servidor não repete). */
export function comPrazo(p: Promise<Resposta>, ms: number): Promise<Resposta> {
  return new Promise(res => {
    const t = setTimeout(() => res({ ok: false, codigo: 'REDE', mensagem: '' }), ms);
    void p.then(r => { clearTimeout(t); res(r); });
  });
}

export function enfileirar(fila: readonly AcaoNaFila[], acao: AcaoNaFila): AcaoNaFila[] {
  return fila.some(f => f.chave === acao.chave) ? [...fila] : [...fila, acao];
}

/** Envia na ordem. Se a rede cai no meio, para e guarda o que faltou (na mesma ordem). */
export async function enviarFila(fila: readonly AcaoNaFila[], enviar: (a: AcaoNaFila) => Promise<Resposta>): Promise<{ restante: AcaoNaFila[]; feitos: ResultadoFila[] }> {
  const feitos: ResultadoFila[] = [];
  for (let i = 0; i < fila.length; i++) {
    const resposta = await enviar(fila[i]);
    if (!resposta.ok && tentaDeNovo(resposta.codigo)) return { restante: fila.slice(i), feitos };
    feitos.push({ acao: fila[i], resposta });
  }
  return { restante: [], feitos };
}

/** Só aceita o que reconhece: fila gravada por outra versão não pode travar o app. */
export function lerFila(bruto: string | null): AcaoNaFila[] {
  try {
    const l = JSON.parse(bruto ?? '[]') as unknown;
    if (!Array.isArray(l)) return [];
    return l.filter((a): a is AcaoNaFila => !!a && typeof a.chave === 'string' && typeof a.rotulo === 'string' && typeof a.quando === 'number'
      && !!a.comando && ['sessoes', 'pedidos', 'cozinha'].includes(a.comando.familia) && typeof a.comando.rota === 'string' && typeof a.comando.corpo === 'object');
  } catch { return []; }
}

/** UUID v4: o servidor exige GUID na chave. */
export function novaChave(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
