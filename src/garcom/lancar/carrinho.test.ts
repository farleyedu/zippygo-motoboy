import type { ItemMesa, MesaDetalhe } from '../mesa/tipos';
import { adicionar, alergiaDe, alternarAlergia, buscar, Cardapio, faltando, jaPediram, LinhaCarrinho, maisPedidos, marcarOpcao, MESA, moeda, montarItens, porAlvo, precisaEscolher, precoComAdicionais, Produto, quantos, rotuloDoPedido, temEtapas, textoObs, tirarUm, total, ultimaRodada } from './carrinho';

const produto = (id: string, nome: string, preco: number, x: Partial<Produto> = {}): Produto => ({ id, categoriaId: 'prin', nome, descricao: null, foto: null, preco, acabou: false, pedidosHoje: 0, combina: null, grupos: [], ...x });
const ponto = { id: 'g1', nome: 'Ponto da carne', min: 1, max: 1, opcoes: [{ id: 'o1', nome: 'Ao ponto', preco: 0 }, { id: 'o2', nome: 'Bem passada', preco: 0 }] };
const CARD: Cardapio = {
  autonomia: { regras: {}, limiteCortesia: 0 },
  categorias: [{ id: 'ent', nome: 'Entradas', emoji: null, foto: null, tipo: 'entrada', bebida: false }, { id: 'prin', nome: 'Na brasa', emoji: null, foto: null, tipo: 'principal', bebida: false }, { id: 'beb', nome: 'Bebidas', emoji: null, foto: null, tipo: 'outro', bebida: true }],
  produtos: [produto('pic', 'Picanha', 89.9, { grupos: [ponto], pedidosHoje: 4 }), produto('piz', 'Pizza calabresa', 52, {}), produto('pink', 'Pink lemonade', 16, { categoriaId: 'beb' }), produto('cho', 'Chope Pilsen', 14.9, { categoriaId: 'beb', pedidosHoje: 42 }), produto('bol', 'Bolinho', 34.9, { categoriaId: 'ent' }), produto('gin', 'Gin tônica', 32.9, { categoriaId: 'beb', acabou: true })],
};
const preco = (l: LinhaCarrinho) => CARD.produtos.find(p => p.id === l.produtoId)!.preco;
const burger = produto('bur', 'Burger', 30, { grupos: [{ id: 'e', nome: 'Extras', min: 1, max: 2, opcoes: [{ id: 'bacon', nome: 'Bacon', preco: 5 }, { id: 'molho', nome: 'Molho', preco: 0 }] }] });
const item = (id: string, x: Partial<ItemMesa> = {}): ItemMesa => ({ id, pedidoId: 'p1', produtoId: 'cho', nome: 'Chope Pilsen', foto: null, qtd: 1, preco: 14.9, estado: 'entregue', estacaoId: 'bar', obs: null, alergia: null, comandaIds: ['cm'], tipoPrato: 'outro', bebida: true, refazer: 0, motivoVoltou: null, esperandoGerente: false, esperandoEntrada: false, semPainel: false, cortesia: false, quemLeva: 'garcom', pedidoEm: '2026-12-01T20:00:00Z', tPronto: null, pegouEm: null, pegouNome: null, ...x });
const MESA7: MesaDetalhe = {
  mesaId: 'm7', sessaoId: 's', mesas: [], lidoEm: 0, itens: [],
  pessoas: [{ id: 'lu', nome: 'Lucas Dias', cadeiraId: null, cor: '', alergia: 'castanha' }, { id: 'ju', nome: 'Júlia', cadeiraId: null, cor: '', alergia: null }, { id: 'be', nome: 'Bento', cadeiraId: null, cor: '', alergia: null }],
  comandas: [{ id: 'cm', tipo: 'coletiva', pessoaId: null, nome: 'Mesa', ordem: 0, aberta: true }, { id: 'cl', tipo: 'individual', pessoaId: 'lu', nome: 'Lucas', ordem: 1, aberta: true }, { id: 'cj', tipo: 'individual', pessoaId: 'ju', nome: 'Júlia', ordem: 2, aberta: true }],
};
const linha = (produtoId: string, x: Partial<LinhaCarrinho> = {}): Omit<LinhaCarrinho, 'k'> => ({ produtoId, qtd: 1, obs: [], outra: '', opcoes: {}, alergia: '', alvo: MESA, ...x });
const monta = (...l: Omit<LinhaCarrinho, 'k'>[]) => l.reduce<LinhaCarrinho[]>((c, x) => adicionar(c, x), []);

describe('achar o prato', () => {
  it('com 2 letras acha o começo das palavras; com 3, qualquer pedaço; sem acento', () => {
    expect(buscar(CARD.produtos, 'pi').map(p => p.nome)).toEqual(['Picanha', 'Pizza calabresa', 'Pink lemonade', 'Chope Pilsen']);
    expect(buscar(CARD.produtos, 'p')).toEqual([]);
    expect(buscar(CARD.produtos, 'nha').map(p => p.id)).toEqual(['pic']);
    expect(buscar(CARD.produtos, 'TONICA').map(p => p.id)).toEqual(['gin']);
  });
  it('mais pedidos do dia, do maior para o menor', () => { expect(maisPedidos(CARD.produtos).map(p => p.id)).toEqual(['cho', 'pic']); });
});

describe('carrinho', () => {
  it('2 picanhas e 2 chopes: o ＋ soma no mesmo, por pessoa', () => {
    const c = monta(linha('pic', { qtd: 2, opcoes: { g1: ['Ao ponto'] }, alvo: 'lu' }), linha('cho'), linha('cho'));
    expect(c).toHaveLength(2);
    expect(quantos(c)).toBe(4);
    expect(total(c, preco)).toBeCloseTo(209.6, 2);
    expect(monta(linha('cho'), linha('cho', { alvo: 'ju' }))).toHaveLength(2);
    expect(monta(linha('cho'), linha('cho', { obs: ['sem gelo'] }))).toHaveLength(2);
  });
  it('tirar um mexe no último e some quando zera', () => {
    const c = monta(linha('cho', { qtd: 2 }), linha('cho', { alvo: 'ju' }));
    expect(tirarUm(c, 'cho').map(l => [l.alvo, l.qtd])).toEqual([[MESA, 2]]);
    expect(tirarUm([], 'cho')).toEqual([]);
  });
  it('opção obrigatória precisa ser escolhida; adicional pago soma no preço', () => {
    const p = CARD.produtos[0];
    expect(precisaEscolher(p)).toBe(true);
    expect(faltando(p, {})?.id).toBe('g1');
    expect(faltando(p, { g1: ['Ao ponto'] })).toBeNull();
    expect(precisaEscolher(burger)).toBe(true);
    expect(precoComAdicionais(burger, { e: ['Molho'] })).toBe(30);
    expect(precoComAdicionais(burger, { e: ['Bacon', 'Molho'] })).toBe(35);
    expect(montarItens(monta(linha('bur', { opcoes: { e: ['Bacon', 'Molho'] } })), MESA7, [burger])).toEqual([{ produtoId: 'bur', qtd: 1, adicionalIds: ['bacon'], obs: 'Bacon · Molho' }]);
  });
  it('um só troca; vários respeitam o máximo', () => {
    expect(marcarOpcao(ponto, { g1: ['Ao ponto'] }, 'Bem passada')).toEqual({ g1: ['Bem passada'] });
    const g = { ...ponto, min: 0, max: 2 };
    expect(marcarOpcao(g, { g1: ['a', 'b'] }, 'c')).toEqual({ g1: ['a', 'b'] });
    expect(marcarOpcao(g, { g1: ['a', 'b'] }, 'a')).toEqual({ g1: ['b'] });
  });
  it('alergia: a da ficha, ou a que já foi num item da conta da pessoa; mesa toda não tem', () => {
    expect(alergiaDe(MESA7, 'lu')).toBe('castanha');
    expect(alergiaDe({ ...MESA7, itens: [item('a', { alergia: 'Alergia a glúten', comandaIds: ['cj'] })] }, 'ju')).toBe('glúten');
    expect(alergiaDe(MESA7, MESA)).toBe('');
    expect(alternarAlergia('castanha', 'glúten')).toBe('castanha, glúten');
    expect(alternarAlergia('castanha, glúten', 'castanha')).toBe('glúten');
  });
});

describe('mandar', () => {
  it('cada um na sua conta; opção e observação viram texto; mesa toda vai sem conta (o servidor usa a da mesa)', () => {
    const c = monta(linha('pic', { qtd: 2, opcoes: { g1: ['Ao ponto'] }, obs: ['sem cebola'], outra: ' bem quente ', alergia: 'castanha', alvo: 'lu' }), linha('cho'));
    expect(montarItens(c, MESA7, CARD.produtos)).toEqual([{ produtoId: 'pic', qtd: 2, obs: 'Ao ponto · sem cebola · bem quente', alergia: 'castanha', comandaIds: ['cl'] }, { produtoId: 'cho', qtd: 1 }]);
  });
  it('pessoa sem conta, ou conta já fechada: vai na mesa e a observação diz para quem', () => {
    expect(montarItens(monta(linha('cho', { alvo: 'be' })), MESA7, CARD.produtos)).toEqual([{ produtoId: 'cho', qtd: 1, obs: 'para Bento' }]);
    const fechada = { ...MESA7, comandas: MESA7.comandas.map(x => (x.id === 'cl' ? { ...x, aberta: false } : x)) };
    expect(montarItens(monta(linha('cho', { alvo: 'lu' })), fechada, CARD.produtos)[0]).toEqual({ produtoId: 'cho', qtd: 1, obs: 'para Lucas Dias' });
  });
  it('observação cabe no limite do servidor', () => { expect(textoObs({ obs: ['x'.repeat(150)], outra: 'y'.repeat(120), opcoes: {} })).toHaveLength(200); });
  it('segurar o principal só quando há entrada e principal', () => {
    expect(temEtapas(monta(linha('bol'), linha('piz')), CARD)).toBe(true);
    expect(temEtapas(monta(linha('piz'), linha('cho')), CARD)).toBe(false);
  });
  it('revisão por pessoa, mesa toda primeiro', () => { expect(porAlvo(monta(linha('cho', { alvo: 'ju' }), linha('piz'), linha('pic', { alvo: 'lu' })), MESA7).map(x => x.alvo)).toEqual([MESA, 'lu', 'ju']); });
  it('na fila aparece o que é', () => { expect(rotuloDoPedido('7', montarItens(monta(linha('pic', { qtd: 2 }), linha('cho', { qtd: 2 })), MESA7, CARD.produtos), id => CARD.produtos.find(p => p.id === id)!.nome)).toBe('Mesa 7: 2× Picanha · 2× Chope Pilsen'); });
  it('dinheiro em reais', () => { expect([moeda(1234.5), moeda(0)]).toEqual(['R$ 1.234,50', 'R$ 0,00']); });
});

describe('mais uma rodada', () => {
  const novo = '2026-12-01T21:00:00Z';
  it('só as bebidas do último pedido que teve bebida, com a conta de cada um', () => {
    const m = { ...MESA7, itens: [item('velho'), item('a', { pedidoId: 'p2', pedidoEm: novo, comandaIds: ['cl'] }), item('b', { pedidoId: 'p2', pedidoEm: novo, comandaIds: ['cm'], qtd: 2 }), item('prato', { pedidoId: 'p3', pedidoEm: '2026-12-01T22:00:00Z', bebida: false, produtoId: 'pic' })] };
    expect(ultimaRodada(m, CARD).map(l => [l.quem, l.qtd, l.comandaIds])).toEqual([['Lucas', 1, ['cl']], ['Mesa toda', 2, ['cm']]]);
  });
  it('acabou, cancelada ou refeita fica de fora; conta fechada cai na mesa', () => {
    const m = { ...MESA7, comandas: MESA7.comandas.map(x => (x.id === 'cl' ? { ...x, aberta: false } : x)), itens: [item('g', { produtoId: 'gin' }), item('r', { refazer: 1 }), item('c', { estado: 'cancelado' }), item('a', { comandaIds: ['cl'] })] };
    expect(ultimaRodada(m, CARD).map(l => [l.produtoId, l.quem, l.comandaIds])).toEqual([['cho', 'Mesa toda', []]]);
  });
  it('rodada repete o adicional pago; se ele saiu do cardápio, fica de fora', () => {
    const card = { ...CARD, produtos: [...CARD.produtos, { ...burger, categoriaId: 'beb' }] };
    const m = { ...MESA7, itens: [item('a', { produtoId: 'bur', adicionalIds: ['bacon'] }), item('b', { produtoId: 'bur', adicionalIds: ['sumiu'] })] };
    expect(ultimaRodada(m, card).map(l => [l.adicionalIds, l.preco])).toEqual([[['bacon'], 35]]);
  });
  it('desta mesa já pediram: sem repetir, do mais novo para o mais antigo', () => { expect(jaPediram({ ...MESA7, itens: [item('a'), item('b', { produtoId: 'pic', pedidoEm: novo }), item('c')] }, CARD).map(p => p.id)).toEqual(['pic', 'cho']); });
});
