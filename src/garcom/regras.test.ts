import { acaoDe, acaoDeslizar, aproveite, contar, corDoTempo, durCurta, ehMinha, minhasAreas, novidades, paraVoce, passarPara, precisa, resumoDaEntrada, sugerirMesas, tarefas } from './regras';
import type { ItemLevar, MesaSalao, Retrato } from './tipos';

const AGORA = Date.parse('2026-12-01T21:00:00Z');
const ha = (min: number) => new Date(AGORA - min * 60000).toISOString();
const mesa = (n: number, x: Partial<MesaSalao> = {}): MesaSalao => ({ mesaId: `m${n}`, numero: String(n), pisoId: 't', setorId: 'varanda', capacidade: 4, status: 'ocupada', versao: 3, motivoBloqueio: null, sessaoId: `s${n}`, juntaCom: null, alertas: [], icone: null, garcomId: 'eu', garcomNome: 'Gabi', qtdPessoas: 2, minutos: 30, abertaEm: ha(30), reserva: null, ...x });
const prato = (id: string, n: number, min: number, x: Partial<ItemLevar> = {}): ItemLevar => ({ itemId: id, pedidoId: 'p' + id, mesaId: `m${n}`, mesaNumero: String(n), nome: 'Picanha', foto: null, qtd: 1, garcomId: 'eu', desde: ha(min), pegouEm: null, pegouNome: null, estado: 'pronto', ...x });
const retrato = (x: { salao?: MesaSalao[]; pedidos?: Partial<Retrato['pedidos']>; resumo?: Partial<Retrato['resumo']> } = {}): Retrato => ({
  ponto: null, salao: x.salao ?? [mesa(7), mesa(8), mesa(9)], cozinha: [], lidoEm: AGORA,
  pedidos: { garcomId: 'eu', paraLevar: [], aCaminho: [], aprovar: [], naCozinha: 0, retirada: [], ...x.pedidos },
  resumo: { pessoaId: 'eu', nome: 'Gabi Torres', papel: 'garcom', agora: ha(0), mesas: [], chamados: [], colegas: [], feitos: { total: 0, mediaLevarSeg: null, mesasAtendidas: 0, ultimos: [] }, solicitacoes: [], ...x.resumo },
});
const chamado = (id: string, n: number, min: number, x = {}) => ({ id, mesaId: `m${n}`, tipo: 'garcom', motivo: 'Guardanapo', pessoaNome: null, estado: 'aberto', garcomId: null, aCaminhoPor: null, aCaminhoMeu: false, criadoEm: ha(min), ...x });
const limpar = (n: number, min: number) => ({ mesaId: `m${n}`, contaPedidaEm: null, ultimoPedidoEm: null, limparDesde: ha(min), limparGarcomId: 'eu' });

describe('tarefas', () => {
  it('ordem: atrasado > cliente esperando > prato esfriando > o resto', () => {
    const r = retrato({
      salao: [mesa(7), mesa(8), mesa(9), mesa(10, { status: 'aguardando_limpeza', garcomId: null })],
      pedidos: { paraLevar: [prato('a', 7, 5), prato('b', 9, 1)] }, resumo: { chamados: [chamado('c', 8, 0.5)], mesas: [limpar(10, 2)] },
    });
    expect(tarefas(r, AGORA).map(t => [t.tipo, t.mesaNumero, t.urg])).toEqual([['entregar', '7', 3], ['chamado', '8', 2], ['entregar', '9', 1], ['limpeza', '10', 0]]);
  });
  it('pratos da mesma mesa viram uma tarefa; a caminho é outra e só pede Entreguei', () => {
    const r = retrato({ pedidos: { paraLevar: [prato('a', 7, 1), prato('b', 7, 2)], aCaminho: [prato('c', 8, 3, { pegouEm: ha(1) })] } });
    const [x, y] = ['en-m7', 'ca-m8'].map(id => tarefas(r, AGORA).find(t => t.id === id)!);
    expect(x.levar).toHaveLength(2);
    expect(acaoDe(x)).toMatchObject({ curto: 'Peguei', semDesfazer: true, comando: { rota: 'pegar-prato', corpo: { itemIds: ['a', 'b'] } } });
    expect(acaoDeslizar(x).comando).toMatchObject({ rota: 'entregar' });
    expect(acaoDe(y)).toMatchObject({ curto: 'Entreguei', comando: { rota: 'entregar', corpo: { itemIds: ['c'] } } });
  });
  it('retirada do cliente nunca vira tarefa', () => {
    expect(tarefas(retrato({ pedidos: { retirada: [prato('a', 7, 9, { estado: 'aguardando_retirada' })] } }), AGORA)).toEqual([]);
  });
  it('garçom não vê o que é de outro; gerente vê tudo', () => {
    const salao = [mesa(7, { garcomId: 'outro', alertas: ['conta_pedida'] })];
    expect(tarefas(retrato({ salao }), AGORA)).toEqual([]);
    expect(tarefas(retrato({ salao, resumo: { papel: 'gerente' } }), AGORA).map(t => t.tipo)).toEqual(['conta']);
  });
  it('chamado passado para mim aparece mesmo com a mesa de outro; mesa sem garçom aparece para todos', () => {
    const r = retrato({ salao: [mesa(7, { garcomId: 'outro' }), mesa(8, { garcomId: null })], resumo: { chamados: [chamado('c', 7, 1, { garcomId: 'eu' }), chamado('d', 8, 1)] } });
    expect(tarefas(r, AGORA).map(t => t.mesaNumero).sort()).toEqual(['7', '8']);
    expect(ehMinha(mesa(1, { garcomId: null, status: 'livre' }), 'eu')).toBe(false);
  });
  it('mesa juntada não repete a tarefa da principal', () => {
    const r = retrato({ salao: [mesa(7, { alertas: ['conta_pedida'] }), mesa(8, { alertas: ['conta_pedida'], juntaCom: 'm7' })] });
    expect(tarefas(r, AGORA)).toHaveLength(1);
  });
  it('escondida (esperando desfazer) some; adiada fica marcada e volta no tempo certo', () => {
    const r = retrato({ resumo: { chamados: [chamado('c', 7, 1)] } });
    expect(tarefas(r, AGORA, {}, new Set(['ch-c']))).toEqual([]);
    expect(tarefas(r, AGORA, { 'ch-c': AGORA + 60000 })[0].adiadaAte).toBe(AGORA + 60000);
    expect(tarefas(r, AGORA + 61000, { 'ch-c': AGORA + 60000 })[0].adiadaAte).toBe(0);
  });
  it('contador por grupo', () => {
    const r = retrato({ salao: [mesa(7, { alertas: ['sem_pedido'] }), mesa(8, { alertas: ['conta_pedida'] })], resumo: { chamados: [chamado('c', 7, 1)] } });
    expect(contar(tarefas(r, AGORA))).toEqual({ levar: 0, chamado: 1, conta: 1, aprovar: 0, outras: 1, total: 3 });
  });
  it('liberar mesa manda a versão; conta abre a mesa', () => {
    const r = retrato({ salao: [mesa(7, { alertas: ['conta_pedida'] }), mesa(9, { status: 'aguardando_limpeza', garcomId: null, versao: 11 })], resumo: { mesas: [limpar(9, 1)] } });
    const ts = tarefas(r, AGORA);
    expect(acaoDe(ts.find(t => t.tipo === 'limpeza')!).comando?.corpo).toEqual({ mesaId: 'm9', versaoMesa: 11 });
    expect(acaoDe(ts.find(t => t.tipo === 'conta')!)).toMatchObject({ abre: 'mesa' });
  });
});

describe('passar para um colega', () => {
  const r = retrato({ salao: [mesa(7, { alertas: ['sem_pedido'] })], pedidos: { paraLevar: [prato('a', 7, 1)] }, resumo: { chamados: [chamado('c', 7, 1)] } });
  it('prato e chamado passam sozinhos; o resto passa a mesa', () => {
    const rota = (tipo: string) => passarPara(tarefas(r, AGORA).find(t => t.tipo === tipo)!, 'lia').comando;
    expect(rota('entregar')).toEqual({ familia: 'pedidos', rota: 'passar-entrega', corpo: { itemIds: ['a'], garcomId: 'lia' } });
    expect(rota('chamado')).toEqual({ familia: 'sessoes', rota: 'passar-chamado', corpo: { chamadoId: 'c', garcomId: 'lia' } });
    expect(rota('sem_pedido')).toEqual({ familia: 'sessoes', rota: 'atender-mesa', corpo: { mesaId: 'm7', versaoMesa: 3, garcomId: 'lia' } });
  });
});

describe('aproveite o caminho', () => {
  it('junta o que está na mesma área e deixa aprovar fora do lote', () => {
    const r = retrato({
      salao: [mesa(7), mesa(8), mesa(9, { setorId: 'bar' })], resumo: { chamados: [chamado('c', 8, 1), chamado('d', 9, 1)] },
      pedidos: { paraLevar: [prato('a', 7, 1)], aprovar: [{ pedidoId: 'p1', mesaId: 'm7', mesaNumero: '7', origem: 'cliente', criadoEm: ha(1), escaladoPara: null, itens: [] }] },
    });
    const a = aproveite(tarefas(r, AGORA), id => (id === 'm9' ? 'Bar' : 'Varanda'))!;
    expect(a.area).toBe('Varanda');
    expect(a.lista).toHaveLength(3);
    expect(a.lote.map(t => t.tipo).sort()).toEqual(['chamado', 'entregar']);
  });
  it('uma coisa só não agrupa', () => {
    expect(aproveite(tarefas(retrato({ resumo: { chamados: [chamado('c', 8, 1)] } }), AGORA), () => 'Varanda')).toBeNull();
  });
});

describe('salão', () => {
  const livre = (n: number, x: Partial<MesaSalao>) => mesa(n, { status: 'livre', garcomId: null, ...x });
  const salao = [mesa(1), livre(2, { capacidade: 2 }), livre(3, { capacidade: 8 }), livre(4, { setorId: 'bar' }), livre(5, { alertas: ['reserva_chegando'] })];
  const areas = minhasAreas(salao, 'eu');
  it('sugere na minha área, com lugares certos e sem reserva', () => {
    expect(sugerirMesas(salao, 2, areas).map(m => m.numero)).toEqual(['2', '3', '4']);
    expect(sugerirMesas(salao, 3, areas).map(m => m.numero)).toEqual(['3', '4']);
    expect(sugerirMesas(salao, 9, areas)).toEqual([]);
  });
  it('faixa Para você: urgente primeiro e as livres da área no fim', () => {
    const r = retrato({ salao, pedidos: { paraLevar: [prato('a', 1, 0)] }, resumo: { chamados: [chamado('c', 1, 2)] } });
    expect(paraVoce(tarefas(r, AGORA), salao, areas).map(p => p.texto)).toEqual(['Mesa 1 chamou', 'Mesa 1: prato pronto', '3 livres na sua área']);
  });
  it('um ícone por mesa: chamado antes de prato', () => {
    const r = retrato({ pedidos: { paraLevar: [prato('a', 7, 0)] }, resumo: { chamados: [chamado('c', 7, 2)] } });
    expect(precisa('m7', tarefas(r, AGORA))).toEqual({ k: 'chamado', texto: 'Cliente chamou', n: 2 });
    expect(precisa('m8', tarefas(r, AGORA)).k).toBe('ok');
  });
});

describe('avisos', () => {
  const ts = () => tarefas(retrato({ resumo: { chamados: [chamado('c', 7, 1)] }, pedidos: { paraLevar: [prato('a', 8, 1)] } }), AGORA);
  it('a primeira leitura não avisa; depois só o que é novo, uma vez', () => {
    const a = novidades(null, ts(), false);
    expect(a.novas).toEqual([]);
    expect(novidades(a.vistos, ts(), false).novas).toEqual([]);
    expect(novidades({ 'ch-c': 1 }, ts(), false).novas.map(t => t.id)).toEqual(['en-m8']);
  });
  it('em pausa, prato pronto espera e cliente chamando chega', () => {
    expect(novidades({}, ts(), true).novas.map(t => t.id)).toEqual(['ch-c']);
  });
  it('o prato que ele acabou de pegar não avisa', () => {
    const r = retrato({ pedidos: { aCaminho: [prato('a', 8, 1, { pegouEm: ha(0) })] } });
    expect(novidades({}, tarefas(r, AGORA), false).novas).toEqual([]);
  });
  it('adiada que voltou avisa de novo', () => {
    const r = retrato({ resumo: { chamados: [chamado('c', 7, 1)] } });
    const v = novidades({ 'ch-c': 1 }, tarefas(r, AGORA, { 'ch-c': AGORA + 1000 }), false).vistos;
    expect(novidades(v, tarefas(r, AGORA + 2000, { 'ch-c': AGORA + 1000 }), false).novas).toHaveLength(1);
  });
});

describe('tempo e entrada', () => {
  it('cores por tipo', () => {
    expect([1, 2, 4].map(m => corDoTempo('entregar', m))).toEqual(['verde', 'amarelo', 'vermelho']);
    expect([4, 5, 10].map(m => corDoTempo('limpeza', m))).toEqual(['verde', 'amarelo', 'vermelho']);
  });
  it('duração curta', () => { expect([null, 0.5, 1.67, 2, 75].map(durCurta)).toEqual(['—', '30s', '1min40', '2min', '1h15']); });
  it('resumo da entrada conta só o que é meu', () => {
    const r = retrato({ salao: [mesa(7), mesa(8, { garcomId: 'outro' })], pedidos: { paraLevar: [prato('a', 7, 1), prato('b', 7, 1)] }, resumo: { chamados: [chamado('c', 7, 1)] } });
    expect(resumoDaEntrada(r, AGORA)).toMatchObject({ pessoas: 2, pedidos: 0, chamados: 1, prontos: 2 });
  });
});
