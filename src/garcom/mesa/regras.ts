// Mesa do garçom (P13): autonomia (sozinho · com motivo · pede o gerente), itens por situação e o que dá para fazer com cada um. Puro.
import type { AcaoNaFila } from '../fila';
import type { Autonomia } from '../lancar/carrinho';
import type { ItemMesa, MesaDetalhe } from './tipos';

export type Modo = 'sozinho' | 'motivo' | 'gerente';
export const ANTES_DA_COZINHA = ['rascunho', 'aguardando_aprovacao', 'em_fila'];
export const antesDaCozinha = (i: Pick<ItemMesa, 'estado'>) => ANTES_DA_COZINHA.includes(i.estado);

export type AcaoItem = 'itemPessoa' | 'itemMesa' | 'itemOutraMesa' | 'editar' | 'cancelar' | 'pratoVoltou' | 'cortesia' | 'soltarPrincipal' | 'passarMesa' | 'juntarMesas';
/** Nesses o servidor exige o motivo sempre, mesmo quando a casa deixa o garçom fazer sozinho ou quando pede o gerente. */
const SEMPRE_MOTIVO: readonly AcaoItem[] = ['cancelar', 'pratoVoltou', 'cortesia'];

export function chaveDaRegra(acao: AcaoItem, item?: Pick<ItemMesa, 'estado'>): string {
  if (acao === 'editar') return item && !antesDaCozinha(item) ? 'itemDepois' : 'editarAntes';
  if (acao === 'cancelar') return item && !antesDaCozinha(item) ? 'itemDepois' : 'cancelarAntes';
  return acao;
}

/** Padrão da casa quando a regra não chegou (contrato §5). */
const PADRAO: Record<string, Modo> = { cancelarAntes: 'motivo', pratoVoltou: 'motivo', itemDepois: 'gerente', cortesia: 'gerente' };

export function modoDe(aut: Autonomia | null | undefined, gestor: boolean, acao: AcaoItem, item?: Pick<ItemMesa, 'estado' | 'preco' | 'qtd'>): Modo {
  if (gestor) return 'sozinho';
  if (acao === 'cortesia' && item && aut && aut.limiteCortesia > 0 && item.preco * item.qtd <= aut.limiteCortesia) return 'sozinho';
  const chave = chaveDaRegra(acao, item), v = aut?.regras[chave];
  return v === 'sozinho' || v === 'motivo' || v === 'gerente' ? v : PADRAO[chave] ?? 'sozinho';
}
export const pedeMotivo = (modo: Modo, acao: AcaoItem) => modo === 'motivo' || SEMPRE_MOTIVO.includes(acao);

export type Situacao = 'pronto' | 'cozinha' | 'balcao' | 'entregue';
export const SITUACOES: { k: Situacao; titulo: string; estados: string[] }[] = [
  { k: 'pronto', titulo: 'Prontos para levar', estados: ['pronto'] },
  { k: 'cozinha', titulo: 'Na cozinha', estados: ['em_fila', 'em_preparo', 'aguardando_aprovacao'] },
  { k: 'balcao', titulo: 'No balcão, o cliente busca', estados: ['aguardando_retirada'] },
  { k: 'entregue', titulo: 'Já entregues', estados: ['entregue'] },
];
export const porSituacao = (itens: readonly ItemMesa[]) => SITUACOES.map(s => ({ ...s, itens: itens.filter(i => s.estados.includes(i.estado)) })).filter(s => s.itens.length);

const ESTADO: Record<string, string> = { aguardando_aprovacao: 'Esperando aprovação', em_fila: 'Na fila', em_preparo: 'Em preparo', pronto: 'Pronto', aguardando_retirada: 'No balcão', entregue: 'Entregue' };
export function rotuloEstado(i: ItemMesa): string {
  if (i.estado === 'pronto' && i.pegouEm) return `${(i.pegouNome ?? '').split(' ')[0] || 'Alguém'} pegou`;
  if (i.esperandoEntrada) return 'Espera a entrada';
  return ESTADO[i.estado] ?? i.estado;
}

/** De quem é o item: nome, "Dividido" ou "Mesa toda". */
export function donoDe(i: ItemMesa, mesa: MesaDetalhe): string {
  if (i.comandaIds.length > 1) return 'Dividido';
  const c = mesa.comandas.find(x => x.id === i.comandaIds[0]);
  if (!c || c.tipo === 'coletiva') return 'Mesa toda';
  return (mesa.pessoas.find(p => p.id === c.pessoaId)?.nome ?? c.nome).split(' ')[0] || 'Cliente';
}
export function itensDe(mesa: MesaDetalhe, alvo: string): ItemMesa[] {
  if (alvo === 'mesa') return mesa.itens;
  const contas = mesa.comandas.filter(c => c.pessoaId === alvo).map(c => c.id);
  return mesa.itens.filter(i => i.comandaIds.some(c => contas.includes(c)));
}

/** Deslizar entrega mesmo antes de alguém marcar pronto; o botão só aparece sozinho no pronto ou quando o setor não tem painel. */
export const podeEntregar = (i: ItemMesa) => ['pronto', 'em_fila', 'em_preparo'].includes(i.estado) && !i.esperandoEntrada;
export const mostraEntreguei = (i: ItemMesa) => i.estado === 'pronto' || (i.semPainel && podeEntregar(i));
export const podePegar = (i: ItemMesa) => i.estado === 'pronto' && !i.pegouEm;

export type OpcaoMenu = { k: 'de' | 'dividir' | 'outra' | 'pegar' | 'retirado' | 'soltar' | 'voltou' | 'editar' | 'cortesia' | 'cancelar'; rotulo: string; modo: Modo; perigo?: boolean };
/** O ⋯ do item. Nada fica desligado sem explicação: o que é do gerente aparece com cadeado. */
export function menuDoItem(i: ItemMesa, mesa: MesaDetalhe, aut: Autonomia | null, gestor: boolean): OpcaoMenu[] {
  const m = (a: AcaoItem) => modoDe(aut, gestor, a, i), contas = mesa.comandas.filter(c => c.aberta), l: OpcaoMenu[] = [];
  if (podePegar(i)) l.push({ k: 'pegar', rotulo: 'Peguei', modo: 'sozinho' });
  if (i.estado === 'aguardando_retirada') l.push({ k: 'retirado', rotulo: 'O cliente buscou', modo: 'sozinho' });
  if (i.esperandoEntrada) l.push({ k: 'soltar', rotulo: 'Soltar o principal', modo: m('soltarPrincipal') });
  if (contas.length > 1) l.push({ k: 'de', rotulo: 'É de…', modo: m('itemPessoa') });
  if (contas.filter(c => c.tipo === 'individual').length > 1) l.push({ k: 'dividir', rotulo: 'Dividir entre pessoas', modo: m('itemPessoa') });
  l.push({ k: 'outra', rotulo: 'Mandar para outra mesa', modo: m('itemOutraMesa') });
  if (i.estado === 'pronto' || i.estado === 'entregue') l.push({ k: 'voltou', rotulo: 'Voltou para a cozinha', modo: m('pratoVoltou') });
  if (i.estado !== 'entregue') l.push({ k: 'editar', rotulo: 'Mudar quantidade ou observação', modo: m('editar') });
  if (!i.cortesia) l.push({ k: 'cortesia', rotulo: 'Dar de cortesia', modo: m('cortesia') });
  if (i.estado !== 'entregue') l.push({ k: 'cancelar', rotulo: 'Cancelar item', modo: m('cancelar'), perigo: true });
  return l;
}
export const MOTIVOS = {
  cancelar: ['Cliente desistiu', 'Pedido errado', 'Acabou'], voltou: ['Veio frio', 'Veio errado', 'Cliente não gostou', 'Faltou algo', 'Demorou demais'],
  cortesia: ['Demorou demais', 'Erro da casa', 'Aniversário', 'Cliente da casa'], outro: ['Cliente pediu', 'Pedido errado'],
};

/** Itens que já têm ação esperando a internet: a linha avisa e não deixa repetir. */
export function itensNaFila(fila: readonly AcaoNaFila[]): ReadonlySet<string> {
  const s = new Set<string>();
  for (const a of fila) {
    const { itemId, itemIds } = a.comando.corpo as { itemId?: unknown; itemIds?: unknown };
    if (typeof itemId === 'string') s.add(itemId);
    if (Array.isArray(itemIds)) itemIds.forEach(i => { if (typeof i === 'string') s.add(i); });
  }
  return s;
}
/** Pedidos desta mesa que ainda esperam a internet. */
export const pedidosNaFila = (fila: readonly AcaoNaFila[], mesaId: string) => fila.filter(a => (a.comando.rota === 'lancar-pedido' || a.comando.rota === 'repetir-rodada') && a.comando.corpo.mesaId === mesaId);

/** Mesa vizinha nas setas ‹ ›, dando a volta. */
export function vizinha(ids: readonly string[], atual: string, passo: 1 | -1): string | null {
  const k = ids.indexOf(atual);
  return ids.length < 2 || k < 0 ? null : ids[(k + passo + ids.length) % ids.length];
}

/** O alvo debaixo do dedo ao soltar o item. */
export type Caixa = { id: string; x: number; y: number; w: number; h: number };
export const alvoEm = (caixas: readonly Caixa[], x: number, y: number, folga = 10) =>
  caixas.find(c => x >= c.x - 2 && x <= c.x + c.w + 2 && y >= c.y - folga && y <= c.y + c.h + folga)?.id ?? null;

/** Resposta do gerente que chegou desde a última leitura. `antes` null = primeira leitura, não avisa. */
export function respostas<T extends { id: string; estado: string }>(antes: Record<string, string> | null, agora: readonly T[]): { novas: T[]; vistos: Record<string, string> } {
  const vistos = Object.fromEntries(agora.map(s => [s.id, s.estado]));
  return { vistos: { ...antes, ...vistos }, novas: antes ? agora.filter(s => antes[s.id] === 'pendente' && (s.estado === 'aprovada' || s.estado === 'recusada')) : [] };
}
