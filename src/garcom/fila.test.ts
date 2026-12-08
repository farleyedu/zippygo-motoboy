import { AcaoNaFila, enfileirar, enviarFila, lerFila, novaChave, Resposta } from './fila';

const acao = (chave: string): AcaoNaFila => ({ chave, rotulo: 'Entregue', quando: 1, comando: { familia: 'pedidos', rota: 'entregar', corpo: { itemIds: ['a'] } } });

describe('fila sem internet', () => {
  it('a mesma chave não entra duas vezes', () => {
    const f = enfileirar([acao('1')], acao('1'));
    expect(enfileirar(f, acao('2')).map(a => a.chave)).toEqual(['1', '2']);
  });
  it('envia na ordem, com a chave original', async () => {
    const foi: string[] = [];
    const r = await enviarFila([acao('1'), acao('2')], async a => { foi.push(a.chave); return { ok: true }; });
    expect(foi).toEqual(['1', '2']);
    expect(r.restante).toEqual([]);
  });
  it('rede caiu no meio: guarda o que faltou; recusado sai da fila', async () => {
    const resp: Record<string, Resposta> = { '1': { ok: false, codigo: 'JA_FEITO', mensagem: 'Lia já entregou' }, '2': { ok: false, codigo: 'REDE', mensagem: '' }, '3': { ok: true } };
    const r = await enviarFila([acao('1'), acao('2'), acao('3')], async a => resp[a.chave]);
    expect(r.feitos.map(f => f.acao.chave)).toEqual(['1']);
    expect(r.restante.map(a => a.chave)).toEqual(['2', '3']);
  });
  it('fila guardada por outra versão não trava o app', () => {
    expect(lerFila('não é json')).toEqual([]);
    expect(lerFila(JSON.stringify([{ chave: 1 }, acao('1'), { ...acao('2'), comando: { familia: 'conta', rota: 'x', corpo: {} } }])).map(a => a.chave)).toEqual(['1']);
    expect(lerFila(null)).toEqual([]);
  });
  it('a chave é um GUID', () => { expect(novaChave()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/); });
});
