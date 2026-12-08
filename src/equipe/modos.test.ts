import { decidirEntrada, funcoesSimuladas, lerFuncoes, lojasDoModo, modosDaConta, outroModo, ehGerenteDaLoja, entraSemPonto } from './modos';
import { avisoPermitido } from './avisosModo';
import { telaAtual } from './rotaAtual';

jest.mock('expo-notifications', () => ({}));

const loja = (funcoes: string[], extra: Record<string, unknown> = {}) => ({ estabelecimentoId: 7, loja: 'Casa Brasa', funcoes, pessoaId: 3, ...extra });

describe('lerFuncoes', () => {
  it('aceita lista solta e envelope { data }', () => {
    expect(lerFuncoes([loja(['garcom'])])).toHaveLength(1);
    expect(lerFuncoes({ success: true, data: [loja(['motoboy'])] })[0].funcoes).toEqual(['motoboy']);
  });
  it('descarta linha sem loja e normaliza funções', () => {
    const r = lerFuncoes([{ loja: 'x', funcoes: ['garcom'] }, loja([' Garcom ', 1 as unknown as string])]);
    expect(r).toHaveLength(1);
    expect(r[0].funcoes).toEqual(['garcom']);
  });
  it('corpo inválido vira lista vazia', () => {
    expect(lerFuncoes(null)).toEqual([]);
    expect(lerFuncoes({ data: 'x' })).toEqual([]);
  });
});

describe('modosDaConta', () => {
  it('garçom puro, motoboy puro e as duas funções', () => {
    expect(modosDaConta(lerFuncoes([loja(['garcom'])]))).toEqual(['garcom']);
    expect(modosDaConta(lerFuncoes([loja(['motoboy'])]))).toEqual(['motoboy']);
    expect(modosDaConta(lerFuncoes([loja(['motoboy']), { ...loja(['garcom']), estabelecimentoId: 8 }]))).toEqual(['motoboy', 'garcom']);
  });
  it('gerente de salão entra no Garçom', () => {
    expect(modosDaConta(lerFuncoes([loja(['gerente_salao'])]))).toEqual(['garcom']);
  });
  it('sem Mesas contratado ou ligado, não abre o Garçom', () => {
    expect(modosDaConta(lerFuncoes([loja(['garcom', 'motoboy'], { mesasContratado: false })]))).toEqual(['motoboy']);
    expect(modosDaConta(lerFuncoes([loja(['garcom'], { mesasLigado: false })]))).toEqual([]);
  });
  it('caixa e cozinha não abrem modo no app', () => {
    expect(modosDaConta(lerFuncoes([loja(['caixa', 'cozinha'])]))).toEqual([]);
  });
  it('lojasDoModo filtra pela função', () => {
    const lojas = lerFuncoes([loja(['motoboy']), { ...loja(['garcom']), estabelecimentoId: 8, loja: 'Outra' }]);
    expect(lojasDoModo(lojas, 'garcom').map(l => l.loja)).toEqual(['Outra']);
  });
});

describe('decidirEntrada', () => {
  it('uma função entra direto', () => {
    expect(decidirEntrada(['garcom'], null)).toEqual({ tipo: 'direto', modo: 'garcom' });
    expect(decidirEntrada(['motoboy'], 'garcom')).toEqual({ tipo: 'direto', modo: 'motoboy' });
  });
  it('duas funções perguntam, a menos que haja escolha lembrada', () => {
    expect(decidirEntrada(['motoboy', 'garcom'], null)).toEqual({ tipo: 'escolher' });
    expect(decidirEntrada(['motoboy', 'garcom'], 'garcom')).toEqual({ tipo: 'direto', modo: 'garcom' });
  });
  it('sem função segue como motoboy (caminho de hoje, pedir vínculo)', () => {
    expect(decidirEntrada([], null)).toEqual({ tipo: 'direto', modo: 'motoboy' });
  });
  it('outroModo alterna', () => {
    expect(outroModo('garcom')).toBe('motoboy');
    expect(outroModo('motoboy')).toBe('garcom');
  });
});

describe('funcoesSimuladas', () => {
  it('vazio usa o servidor', () => { expect(funcoesSimuladas(undefined)).toBeNull(); expect(funcoesSimuladas(' ')).toBeNull(); });
  it('lista vira uma loja de teste', () => { expect(modosDaConta(funcoesSimuladas('motoboy, garcom')!)).toEqual(['motoboy', 'garcom']); });
});

describe('avisos por modo', () => {
  it('avisos de hoje são do motoboy; os do garçom vêm marcados', () => {
    expect(avisoPermitido({ offerId: 'x' }, 'motoboy')).toBe(true);
    expect(avisoPermitido({ offerId: 'x' }, null)).toBe(true);
    expect(avisoPermitido({ offerId: 'x' }, 'garcom')).toBe(false);
    expect(avisoPermitido({ modo: 'garcom' }, 'garcom')).toBe(true);
    expect(avisoPermitido({ modo: 'garcom' }, 'motoboy')).toBe(false);
  });
});

describe('telaAtual', () => {
  it('ignora o grupo do motoboy e mantém os outros', () => {
    expect(telaAtual(['(motoboy)', 'mapa'])).toBe('mapa');
    expect(telaAtual(['(motoboy)'])).toBe('index');
    expect(telaAtual([])).toBe('index');
    expect(telaAtual(['(auth)', 'login'])).toBe('(auth)');
    expect(telaAtual(['(garcom)', 'agora'])).toBe('(garcom)');
  });
});

describe('loja com identificador do servidor', () => {
  // Corpo real de GET /api/me/funcoes (P01): GUID em texto e 'nome' no lugar de 'loja'.
  it('aceita GUID e o nome que o servidor manda', () => {
    const [l] = lerFuncoes({ success: true, data: [{ estabelecimentoId: '0b2f7a52-4a64-4f0e-9d2e-6c1f8a3b9e10', nome: 'Casa Brasa', funcoes: ['garcom'], pessoaId: 'a1b2c3d4-0000-4000-8000-000000000001', mesasContratado: true, mesasLigado: true }] });
    expect(l).toMatchObject({ estabelecimentoId: '0b2f7a52-4a64-4f0e-9d2e-6c1f8a3b9e10', loja: 'Casa Brasa', pessoaId: 'a1b2c3d4-0000-4000-8000-000000000001' });
    expect(modosDaConta([l])).toEqual(['garcom']);
  });
});

describe('dono e gerente', () => {
  it('entram como garçom, mandam como gerente e não batem ponto', () => {
    const [dono, salao] = lerFuncoes([{ estabelecimentoId: 'a', nome: 'A', funcoes: ['dono'] }, { estabelecimentoId: 'b', nome: 'B', funcoes: ['gerente', 'garcom'] }]);
    expect(modosDaConta([dono])).toEqual(['garcom']);
    expect([ehGerenteDaLoja(dono), entraSemPonto(dono)]).toEqual([true, true]);
    expect([ehGerenteDaLoja(salao), entraSemPonto(salao)]).toEqual([true, false]);
  });
});
