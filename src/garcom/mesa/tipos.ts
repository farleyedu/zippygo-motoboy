// Mesa do garçom (P13): pessoas e contas (GET sessoes/mesa/{id}) com os itens (GET garcom/mesa/{id}/itens).
export type Pessoa = { id: string; nome: string | null; cadeiraId: string | null; cor: string; alergia: string | null };
export type Comanda = { id: string; tipo: 'coletiva' | 'individual' | string; pessoaId: string | null; nome: string; ordem: number; aberta: boolean };
export type ItemMesa = {
  id: string; pedidoId: string; produtoId: string; nome: string; foto: string | null; qtd: number; preco: number; estado: string; estacaoId: string;
  obs: string | null; alergia: string | null; comandaIds: string[]; tipoPrato: string; bebida: boolean; refazer: number; motivoVoltou: string | null;
  esperandoGerente: boolean; esperandoEntrada: boolean; semPainel: boolean; cortesia: boolean; quemLeva: string | null; pedidoEm: string; tPronto: string | null;
  pegouEm: string | null; pegouNome: string | null; adicionalIds?: string[];
};
export type MesaDetalhe = { mesaId: string; sessaoId: string | null; mesas: { mesaId: string; numero: string; versao: number }[]; pessoas: Pessoa[]; comandas: Comanda[]; itens: ItemMesa[]; lidoEm: number };
