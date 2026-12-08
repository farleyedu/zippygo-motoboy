import { criarApi, ErroGarcom } from './api';

const mockRenovar = jest.fn(), mockDefinir = jest.fn();
jest.mock('../equipe/equipeApi', () => ({ renovarTokens: (...a: unknown[]) => mockRenovar(...a), definirLoja: (...a: unknown[]) => mockDefinir(...a) }));

const resposta = (status: number, corpo: unknown) => ({ status, json: async () => corpo });
function montar() {
  const estado = { tokens: { accessToken: 'velho', refreshToken: 'r1' } as { accessToken: string; refreshToken: string | null } | null, encerrou: 0 };
  const api = criarApi({ tokens: () => estado.tokens, lojaId: () => 'loja', guardar: async t => { estado.tokens = t; }, encerrou: () => { estado.encerrou++; estado.tokens = null; } });
  return { api, estado };
}
const rede = jest.fn();
beforeEach(() => { rede.mockReset(); mockRenovar.mockReset(); mockDefinir.mockReset(); (globalThis as { fetch: unknown }).fetch = rede; });

describe('sessão do garçom', () => {
  it('token vencido: renova uma vez só, volta para a loja e repete o pedido', async () => {
    const { api, estado } = montar();
    rede.mockImplementation(async (_u: string, o: { headers: { Authorization: string } }) => (o.headers.Authorization === 'Bearer velho' ? resposta(401, {}) : resposta(200, { success: true, data: 'ok' })));
    mockRenovar.mockResolvedValue({ accessToken: 'novo', refreshToken: 'r2' });
    mockDefinir.mockResolvedValue({ accessToken: 'da-loja', refreshToken: 'r3' });
    expect(await Promise.all([api.chamar('GET', '/a'), api.chamar('GET', '/b')])).toEqual(['ok', 'ok']);
    expect(mockRenovar).toHaveBeenCalledTimes(1);
    expect(mockDefinir).toHaveBeenCalledWith({ accessToken: 'novo', refreshToken: 'r2' }, 'loja');
    expect(estado.tokens).toEqual({ accessToken: 'da-loja', refreshToken: 'r3' });
  });
  it('renovação recusada encerra; sem rede não encerra', async () => {
    const a = montar();
    rede.mockResolvedValue(resposta(401, {})); mockRenovar.mockResolvedValue('recusado');
    await expect(a.api.chamar('GET', '/a')).rejects.toMatchObject({ codigo: 'SEM_SESSAO' });
    expect(a.estado.encerrou).toBe(1);
    const b = montar();
    mockRenovar.mockResolvedValue(null);
    await expect(b.api.chamar('GET', '/a')).rejects.toMatchObject({ codigo: 'REDE' });
    expect(b.estado.encerrou).toBe(0);
  });
  it('erro do contrato chega com código; servidor fora e falta de rede viram REDE', async () => {
    const { api } = montar();
    rede.mockResolvedValueOnce(resposta(409, { success: false, error: 'Lia já entregou às 21:03', code: 'JA_FEITO' }));
    const e = await api.comando('pedidos', 'entregar', {}).catch((x: ErroGarcom) => x) as ErroGarcom;
    expect([e.codigo, e.message]).toEqual(['JA_FEITO', 'Lia já entregou às 21:03']);
    rede.mockResolvedValueOnce(resposta(202, { success: false, error: 'Pedido enviado ao gerente.', code: 'AGUARDANDO_GERENTE', details: { solicitacaoId: 's' } }));
    await expect(api.comando('x', 'y', {})).rejects.toMatchObject({ codigo: 'AGUARDANDO_GERENTE', extra: { solicitacaoId: 's' } });
    rede.mockResolvedValueOnce(resposta(503, {}));
    await expect(api.comando('x', 'y', {})).rejects.toMatchObject({ codigo: 'REDE' });
    rede.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.comando('x', 'y', {})).rejects.toMatchObject({ codigo: 'REDE' });
  });
});
