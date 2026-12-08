import type { AcaoNaFila } from '../fila';
import { comPrazo, enviarFila, Resposta, tentaDeNovo } from '../fila';
import type { Autonomia } from '../lancar/carrinho';
import { alvoEm, chaveDaRegra, donoDe, itensDe, itensNaFila, menuDoItem, modoDe, mostraEntreguei, pedeMotivo, pedidosNaFila, podeEntregar, porSituacao, respostas, rotuloEstado, vizinha } from './regras';
import type { ItemMesa, MesaDetalhe } from './tipos';

const item = (x: Partial<ItemMesa> = {}): ItemMesa => ({ id: 'i', pedidoId: 'p', produtoId: 'pic', nome: 'Picanha', foto: null, qtd: 1, preco: 89.9, estado: 'em_fila', estacaoId: 'cozinha', obs: null, alergia: null, comandaIds: ['cm'], tipoPrato: 'principal', bebida: false, refazer: 0, motivoVoltou: null, esperandoGerente: false, esperandoEntrada: false, semPainel: false, cortesia: false, quemLeva: 'garcom', pedidoEm: '', tPronto: null, pegouEm: null, pegouNome: null, ...x });
const MESA7: MesaDetalhe = {
  mesaId: 'm7', sessaoId: 's', mesas: [], lidoEm: 0, itens: [], pessoas: [{ id: 'lu', nome: 'Lucas Dias', cadeiraId: null, cor: '', alergia: null }, { id: 'ju', nome: 'Júlia', cadeiraId: null, cor: '', alergia: null }],
  comandas: [{ id: 'cm', tipo: 'coletiva', pessoaId: null, nome: 'Mesa', ordem: 0, aberta: true }, { id: 'cl', tipo: 'individual', pessoaId: 'lu', nome: 'Lucas', ordem: 1, aberta: true }, { id: 'cj', tipo: 'individual', pessoaId: 'ju', nome: 'Júlia', ordem: 2, aberta: true }],
};
const AUT: Autonomia = { limiteCortesia: 0, regras: { itemPessoa: 'sozinho', itemMesa: 'sozinho', itemOutraMesa: 'sozinho', editarAntes: 'sozinho', cancelarAntes: 'motivo', itemDepois: 'gerente', pratoVoltou: 'motivo', soltarPrincipal: 'sozinho', cortesia: 'gerente' } };
const menu = (i: ItemMesa, aut: Autonomia | null = AUT, gestor = false) => menuDoItem(i, MESA7, aut, gestor).map(o => `${o.k}:${o.modo}`);

describe('autonomia do garçom', () => {
  it('cancelar e mudar dependem de a cozinha ter começado', () => {
    expect(['aguardando_aprovacao', 'em_fila', 'em_preparo', 'pronto'].map(estado => chaveDaRegra('cancelar', { estado }))).toEqual(['cancelarAntes', 'cancelarAntes', 'itemDepois', 'itemDepois']);
    expect(modoDe(AUT, false, 'editar', item())).toBe('sozinho');
    expect(modoDe(AUT, false, 'editar', item({ estado: 'em_preparo' }))).toBe('gerente');
  });
  it('cortesia: gerente por padrão; até o limite da casa, sozinho; gestor sempre pode', () => {
    expect(modoDe(AUT, false, 'cortesia', item())).toBe('gerente');
    expect(modoDe({ ...AUT, limiteCortesia: 100 }, false, 'cortesia', item())).toBe('sozinho');
    expect(modoDe({ ...AUT, limiteCortesia: 100 }, false, 'cortesia', item({ qtd: 2 }))).toBe('gerente');
    expect(modoDe(AUT, true, 'cortesia', item())).toBe('sozinho');
  });
  it('sem a regra lida (sem internet) vale o padrão do contrato', () => {
    expect([modoDe(null, false, 'cortesia', item()), modoDe(null, false, 'cancelar', item()), modoDe(null, false, 'itemPessoa', item())]).toEqual(['gerente', 'motivo', 'sozinho']);
  });
  it('cancelar, voltar e cortesia pedem motivo sempre; o resto só quando a casa pede', () => {
    expect([pedeMotivo('sozinho', 'cancelar'), pedeMotivo('gerente', 'cortesia'), pedeMotivo('sozinho', 'pratoVoltou'), pedeMotivo('sozinho', 'itemPessoa'), pedeMotivo('motivo', 'itemPessoa')]).toEqual([true, true, true, false, true]);
  });
});

describe('itens da mesa', () => {
  it('por situação, na ordem de quem precisa do garçom', () => {
    const l = [item({ id: 'a', estado: 'entregue' }), item({ id: 'b' }), item({ id: 'c', estado: 'pronto' }), item({ id: 'd', estado: 'aguardando_retirada' }), item({ id: 'e', estado: 'aguardando_aprovacao' })];
    expect(porSituacao(l).map(s => [s.k, s.itens.map(i => i.id).join()])).toEqual([['pronto', 'c'], ['cozinha', 'b,e'], ['balcao', 'd'], ['entregue', 'a']]);
  });
  it('entregar: desliza mesmo antes do pronto; o botão só no pronto ou sem painel; segurado e no balcão não', () => {
    expect([item(), item({ estado: 'em_preparo' }), item({ estado: 'pronto' }), item({ estado: 'aguardando_retirada' }), item({ esperandoEntrada: true }), item({ estado: 'entregue' })].map(podeEntregar)).toEqual([true, true, true, false, false, false]);
    expect([item(), item({ semPainel: true }), item({ estado: 'pronto' }), item({ semPainel: true, esperandoEntrada: true })].map(mostraEntreguei)).toEqual([false, true, true, false]);
  });
  it('de quem é: mesa toda, pessoa ou dividido; filtro por pessoa', () => {
    expect([item(), item({ comandaIds: ['cl'] }), item({ comandaIds: ['cl', 'cj'] })].map(i => donoDe(i, MESA7))).toEqual(['Mesa toda', 'Lucas', 'Dividido']);
    const m = { ...MESA7, itens: [item({ id: 'a' }), item({ id: 'b', comandaIds: ['cl'] }), item({ id: 'c', comandaIds: ['cl', 'cj'] })] };
    expect([itensDe(m, 'mesa').length, itensDe(m, 'lu').map(i => i.id), itensDe(m, 'ju').map(i => i.id)]).toEqual([3, ['b', 'c'], ['c']]);
  });
  it('estado em palavras', () => { expect([rotuloEstado(item({ estado: 'pronto', pegouEm: 'x', pegouNome: 'Gabi Torres' })), rotuloEstado(item({ esperandoEntrada: true })), rotuloEstado(item())]).toEqual(['Gabi pegou', 'Espera a entrada', 'Na fila']); });
  it('menu: nada some por permissão; o do gerente vem marcado', () => {
    expect(menu(item())).toEqual(['de:sozinho', 'dividir:sozinho', 'outra:sozinho', 'editar:sozinho', 'cortesia:gerente', 'cancelar:motivo']);
    expect(menu(item({ estado: 'pronto' }))).toEqual(['pegar:sozinho', 'de:sozinho', 'dividir:sozinho', 'outra:sozinho', 'voltou:motivo', 'editar:gerente', 'cortesia:gerente', 'cancelar:gerente']);
    expect(menu(item({ estado: 'entregue', cortesia: true }))).toEqual(['de:sozinho', 'dividir:sozinho', 'outra:sozinho', 'voltou:motivo']);
    expect(menu(item({ estado: 'em_preparo' }), AUT, true)).toContain('cancelar:sozinho');
    expect(menu(item({ esperandoEntrada: true }))).toContain('soltar:sozinho');
    expect(menuDoItem(item(), { ...MESA7, comandas: [MESA7.comandas[0]] }, AUT, false).map(o => o.k)).toEqual(['outra', 'editar', 'cortesia', 'cancelar']);
  });
});

describe('arrastar e setas', () => {
  const caixas = [{ id: 'mesa', x: 0, y: 100, w: 120, h: 48 }, { id: 'lu', x: 128, y: 100, w: 100, h: 48 }];
  it('acha o alvo debaixo do dedo, com folga em cima e embaixo', () => { expect([alvoEm(caixas, 150, 120), alvoEm(caixas, 60, 155), alvoEm(caixas, 60, 200), alvoEm(caixas, 400, 120)]).toEqual(['lu', 'mesa', null, null]); });
  it('setas dão a volta; sozinha não vai a lugar nenhum', () => { expect([vizinha(['a', 'b', 'c'], 'c', 1), vizinha(['a', 'b', 'c'], 'a', -1), vizinha(['a'], 'a', 1), vizinha(['a', 'b'], 'x', 1)]).toEqual(['a', 'c', null, null]); });
});

describe('sem internet', () => {
  const na = (chave: string, rota: string, corpo: Record<string, unknown>): AcaoNaFila => ({ chave, rotulo: 'x', quando: 1, comando: { familia: 'pedidos', rota, corpo } });
  it('itens com ação esperando e pedidos da mesa que ainda não foram', () => {
    const f = [na('1', 'entregar', { itemIds: ['a', 'b'] }), na('2', 'mover-item', { itemId: 'c' }), na('3', 'lancar-pedido', { mesaId: 'm7' }), na('4', 'lancar-pedido', { mesaId: 'm8' }), na('5', 'repetir-rodada', { mesaId: 'm7' })];
    expect([...itensNaFila(f)]).toEqual(['a', 'b', 'c']);
    expect(pedidosNaFila(f, 'm7').map(a => a.chave)).toEqual(['3', '5']);
  });
  it('lança, a resposta se perde, a rede volta: reenvia a mesma chave e o servidor não duplica', async () => {
    const servidor = new Map<string, string>(); let pedidos = 0, cai = true;
    const enviar = async (a: AcaoNaFila): Promise<Resposta> => {
      if (!servidor.has(a.chave)) servidor.set(a.chave, `pedido-${++pedidos}`);
      if (cai) { cai = false; return { ok: false, codigo: 'REDE', mensagem: '' }; }   // gravou, mas o celular não soube
      return { ok: true, dados: { pedidoId: servidor.get(a.chave) } };
    };
    const a = na('k1', 'lancar-pedido', { mesaId: 'm7' });
    const um = await enviarFila([a], enviar);
    expect(um.restante).toEqual([a]);
    const dois = await enviarFila(um.restante, enviar);
    expect(dois.restante).toEqual([]);
    expect(pedidos).toBe(1);
  });
  it('sessão vencida não joga o pedido fora', () => { expect([tentaDeNovo('SEM_SESSAO'), tentaDeNovo('REDE'), tentaDeNovo('VALIDACAO')]).toEqual([true, true, false]); });
  it('rede lenta: passou do prazo vira fila; resposta a tempo vale', async () => {
    jest.useFakeTimers();
    const lenta = comPrazo(new Promise<Resposta>(() => {}), 8000);
    jest.advanceTimersByTime(8000);
    expect(await lenta).toMatchObject({ ok: false, codigo: 'REDE' });
    jest.useRealTimers();
    expect(await comPrazo(Promise.resolve({ ok: true }), 8000)).toEqual({ ok: true });
  });
});

describe('resposta do gerente', () => {
  it('avisa uma vez, só quem estava pendente; a primeira leitura não avisa', () => {
    const p = respostas(null, [{ id: 'a', estado: 'pendente' }, { id: 'b', estado: 'aprovada' }]);
    expect(p.novas).toEqual([]);
    const s = respostas(p.vistos, [{ id: 'a', estado: 'aprovada' }, { id: 'b', estado: 'aprovada' }]);
    expect(s.novas.map(x => x.id)).toEqual(['a']);
    expect(respostas(s.vistos, [{ id: 'a', estado: 'aprovada' }]).novas).toEqual([]);
  });
});
