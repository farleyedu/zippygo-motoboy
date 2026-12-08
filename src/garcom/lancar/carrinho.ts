// Lançar pedido (P13): busca, carrinho por pessoa, observações, alergia, revisão e "mais uma rodada". Puro: sem React e sem rede.
import type { MesaDetalhe } from '../mesa/tipos';

export type Opcao = { id: string; nome: string; preco: number };
export type Grupo = { id: string; nome: string; min: number; max: number; opcoes: Opcao[] };
export type Categoria = { id: string; nome: string; emoji: string | null; foto: string | null; tipo: string; bebida: boolean };
export type Produto = { id: string; categoriaId: string; nome: string; descricao: string | null; foto: string | null; preco: number; acabou: boolean; pedidosHoje: number; combina: string | null; grupos: Grupo[] };
export type Autonomia = { regras: Record<string, string>; limiteCortesia: number };
export type Cardapio = { categorias: Categoria[]; produtos: Produto[]; autonomia: Autonomia };

/** `alvo`: 'mesa' (conta da mesa) ou o id da pessoa. */
export type LinhaCarrinho = { k: number; produtoId: string; qtd: number; obs: string[]; outra: string; opcoes: Record<string, string[]>; alergia: string; alvo: string };
export type ItemNovo = { produtoId: string; qtd: number; obs?: string; alergia?: string; comandaIds?: string[]; adicionalIds?: string[] };

export const MESA = 'mesa';
export const ALERGIAS = ['castanha', 'glúten', 'lactose', 'frutos do mar', 'amendoim'];
export const OBS_MAX = 200;
export const moeda = (v: number) => 'R$ ' + (Number.isFinite(v) ? v : 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Com 2 letras acha o começo de qualquer palavra ("pi" → Picanha, Pizza, Pink lemonade); com 3 ou mais, qualquer pedaço. */
export function buscar(produtos: readonly Produto[], texto: string): Produto[] {
  const q = semAcento(texto.trim());
  if (q.length < 2) return [];
  return produtos.filter(p => { const n = semAcento(p.nome); return q.length >= 3 ? n.includes(q) : n.split(/\s+/).some(w => w.startsWith(q)); });
}

export function maisPedidos(produtos: readonly Produto[], n = 5): Produto[] {
  return produtos.filter(p => p.pedidosHoje > 0).sort((a, b) => b.pedidosHoje - a.pedidosHoje).slice(0, n);
}

export const obrigatorios = (p: Produto) => p.grupos.filter(g => g.min > 0 && g.opcoes.length > 0);
export const precisaEscolher = (p: Produto) => obrigatorios(p).length > 0;
export const faltando = (p: Produto, opcoes: Record<string, string[]>) => obrigatorios(p).find(g => (opcoes[g.id]?.length ?? 0) < Math.min(g.min, g.opcoes.length)) ?? null;
/** Adicionais pagos marcados: são os que somam no preço do item. */
export const pagos = (p: Produto, opcoes: Record<string, string[]>) => p.grupos.flatMap(g => g.opcoes.filter(o => o.preco > 0 && (opcoes[g.id] ?? []).includes(o.nome)));
export const precoComAdicionais = (p: Produto, opcoes: Record<string, string[]>) => pagos(p, opcoes).reduce((s, o) => s + o.preco, p.preco);
/** Um só: troca. Vários: marca até o máximo. */
export function marcarOpcao(g: Grupo, opcoes: Record<string, string[]>, nome: string): Record<string, string[]> {
  const l = opcoes[g.id] ?? [], on = l.includes(nome);
  if (g.max <= 1) return { ...opcoes, [g.id]: on && g.min === 0 ? [] : [nome] };
  if (on) return { ...opcoes, [g.id]: l.filter(x => x !== nome) };
  return l.length >= g.max ? opcoes : { ...opcoes, [g.id]: [...l, nome] };
}

const OBS: [RegExp, string[]][] = [
  [/pizza/, ['sem cebola', 'borda fina', 'bem assada']], [/grelhad|brasa|carne|churrasc/, ['bem passado', 'mal passado', 'sem cebola', 'molho à parte']],
  [/sobremesa|doce/, ['sem calda', 'sorvete à parte']],
];
export function observacoesProntas(c: Categoria | undefined): string[] {
  if (c?.bebida) return ['sem gelo', 'com limão', 'bem gelado'];
  const n = semAcento(c?.nome ?? ''), achou = OBS.find(([r]) => r.test(n));
  return achou ? achou[1] : c?.tipo === 'principal' ? ['sem cebola', 'molho à parte', 'bem passado'] : ['sem cebola', 'molho à parte', 'sem pimenta'];
}

const simples = (l: Pick<LinhaCarrinho, 'obs' | 'outra' | 'opcoes'>) => !l.obs.length && !l.outra && !Object.values(l.opcoes).some(x => x.length);

/** O ＋ da linha soma no que já está igual; o que tem observação ou opção entra como linha própria. */
export function adicionar(cart: readonly LinhaCarrinho[], novo: Omit<LinhaCarrinho, 'k'>, separado = false): LinhaCarrinho[] {
  const igual = !separado && simples(novo) ? cart.find(l => l.produtoId === novo.produtoId && l.alvo === novo.alvo && l.alergia === novo.alergia && simples(l)) : undefined;
  if (igual) return cart.map(l => (l === igual ? { ...l, qtd: l.qtd + novo.qtd } : l));
  return [...cart, { ...novo, k: Math.max(0, ...cart.map(l => l.k)) + 1 }];
}
export function tirarUm(cart: readonly LinhaCarrinho[], produtoId: string): LinhaCarrinho[] {
  const l = [...cart].reverse().find(x => x.produtoId === produtoId);
  return l ? cart.map(x => (x === l ? { ...x, qtd: x.qtd - 1 } : x)).filter(x => x.qtd > 0) : [...cart];
}
export const quantos = (cart: readonly LinhaCarrinho[], f: (l: LinhaCarrinho) => boolean = () => true) => cart.filter(f).reduce((s, l) => s + l.qtd, 0);
export const total = (cart: readonly LinhaCarrinho[], preco: (l: LinhaCarrinho) => number) => cart.reduce((s, l) => s + l.qtd * preco(l), 0);

/** Alergia da pessoa: a da ficha, ou a que já foi mandada em item da conta dela. */
export function alergiaDe(mesa: MesaDetalhe | null, alvo: string): string {
  if (!mesa || alvo === MESA) return '';
  const p = mesa.pessoas.find(x => x.id === alvo);
  if (p?.alergia) return p.alergia;
  const contas = mesa.comandas.filter(c => c.pessoaId === alvo).map(c => c.id);
  return mesa.itens.find(i => i.alergia && i.comandaIds.some(c => contas.includes(c)))?.alergia?.replace(/^alergia( a| de)?\s*/i, '') ?? '';
}
export function alternarAlergia(atual: string, a: string): string {
  const l = atual.split(', ').filter(Boolean);
  return (l.includes(a) ? l.filter(x => x !== a) : [...l, a]).join(', ');
}

export function textoObs(l: Pick<LinhaCarrinho, 'obs' | 'outra' | 'opcoes'>, para = ''): string {
  return [...Object.values(l.opcoes).flat(), ...l.obs, l.outra.trim(), para].filter(Boolean).join(' · ').slice(0, OBS_MAX);
}

export const contaDaPessoa = (mesa: MesaDetalhe | null, pessoaId: string) => mesa?.comandas.find(c => c.pessoaId === pessoaId && c.aberta)?.id ?? null;
export const contaDaMesa = (mesa: MesaDetalhe | null) => mesa?.comandas.find(c => c.tipo === 'coletiva' && c.aberta)?.id ?? null;

/** O que vai para o servidor. Pessoa sem conta própria: entra na conta da mesa e a observação diz para quem é. */
export function montarItens(cart: readonly LinhaCarrinho[], mesa: MesaDetalhe | null, produtos: readonly Produto[]): ItemNovo[] {
  return cart.map(l => {
    const pessoa = l.alvo === MESA ? null : mesa?.pessoas.find(p => p.id === l.alvo) ?? null;
    const conta = pessoa ? contaDaPessoa(mesa, pessoa.id) : null;
    const obs = textoObs(l, pessoa && !conta ? `para ${pessoa.nome ?? 'cliente'}` : '');
    const prod = produtos.find(x => x.id === l.produtoId), adicionalIds = prod ? pagos(prod, l.opcoes).map(o => o.id) : [];
    return { produtoId: l.produtoId, qtd: l.qtd, ...(adicionalIds.length ? { adicionalIds } : {}), ...(obs ? { obs } : {}), ...(l.alergia ? { alergia: l.alergia } : {}), ...(conta ? { comandaIds: [conta] } : {}) };
  });
}

/** Tem entrada e principal: dá para segurar o principal. */
export function temEtapas(cart: readonly LinhaCarrinho[], cardapio: Cardapio): boolean {
  const tipos = new Set(cart.map(l => cardapio.categorias.find(c => c.id === cardapio.produtos.find(p => p.id === l.produtoId)?.categoriaId)?.tipo));
  return tipos.has('entrada') && tipos.has('principal');
}

/** Para quem, na ordem da revisão: mesa toda primeiro. */
export function porAlvo(cart: readonly LinhaCarrinho[], mesa: MesaDetalhe | null): { alvo: string; linhas: LinhaCarrinho[] }[] {
  const ordem = [...new Set([MESA, ...(mesa?.pessoas ?? []).map(p => p.id), ...cart.map(l => l.alvo)])];
  return ordem.map(alvo => ({ alvo, linhas: cart.filter(l => l.alvo === alvo) })).filter(x => x.linhas.length);
}

export type LinhaRodada = { produtoId: string; nome: string; foto: string | null; qtd: number; obs: string; alergia: string; comandaIds: string[]; adicionalIds: string[]; quem: string; preco: number };
/** As bebidas do último pedido que teve bebida, por pessoa. O que acabou, perdeu o adicional ou voltou para refazer fica de fora. */
export function ultimaRodada(mesa: MesaDetalhe | null, cardapio: Cardapio | null): LinhaRodada[] {
  if (!mesa) return [];
  const produto = (id: string) => cardapio?.produtos.find(p => p.id === id);
  const adicionaisDe = (produtoId: string) => produto(produtoId)?.grupos.flatMap(g => g.opcoes) ?? [];
  const serve = mesa.itens.filter(i => i.bebida && i.refazer === 0 && i.estado !== 'cancelado'
    && (!cardapio || (produto(i.produtoId) && !produto(i.produtoId)!.acabou && (i.adicionalIds ?? []).every(id => adicionaisDe(i.produtoId).some(o => o.id === id)))));
  if (!serve.length) return [];
  const ultimo = serve.reduce((a, b) => (b.pedidoEm > a.pedidoEm ? b : a)).pedidoId;
  return serve.filter(i => i.pedidoId === ultimo).map(i => {
    const abertas = i.comandaIds.filter(id => mesa.comandas.some(c => c.id === id && c.aberta));
    const c = abertas.length === 1 ? mesa.comandas.find(x => x.id === abertas[0]) : undefined;
    const quem = c?.pessoaId ? mesa.pessoas.find(p => p.id === c.pessoaId)?.nome?.split(' ')[0] ?? c.nome : abertas.length > 1 ? 'Dividido' : 'Mesa toda';
    const adicionalIds = i.adicionalIds ?? [], atual = produto(i.produtoId);
    const preco = atual ? adicionaisDe(i.produtoId).filter(o => adicionalIds.includes(o.id)).reduce((s, o) => s + o.preco, atual.preco) : i.preco;
    return { produtoId: i.produtoId, nome: i.nome, foto: i.foto, qtd: i.qtd, obs: i.obs && !i.obs.startsWith('↻') ? i.obs : '', alergia: i.alergia ?? '', comandaIds: abertas, adicionalIds, quem, preco };
  });
}

/** "Desta mesa já pediram": do mais novo para o mais antigo, sem repetir. */
export function jaPediram(mesa: MesaDetalhe | null, cardapio: Cardapio | null, n = 8): Produto[] {
  const ids = [...(mesa?.itens ?? [])].sort((a, b) => (a.pedidoEm < b.pedidoEm ? 1 : -1)).map(i => i.produtoId);
  return [...new Set(ids)].map(id => cardapio?.produtos.find(p => p.id === id)).filter((p): p is Produto => !!p).slice(0, n);
}

/** O que aparece na fila sem internet: "Mesa 7: 2× Picanha · 2× Chope". */
export function rotuloDoPedido(numero: string, itens: readonly ItemNovo[], nome: (id: string) => string): string {
  const l = itens.slice(0, 3).map(i => `${i.qtd}× ${nome(i.produtoId)}`).join(' · ');
  return `Mesa ${numero}: ${l}${itens.length > 3 ? ` +${itens.length - 3}` : ''}`;
}
