// Formatos do servidor que o app do garçom usa (P02 ponto, P05 planta, P07 salão, P08 pedidos e cozinha, P12 resumo).

export type StatusMesa = 'livre' | 'reservada' | 'ocupada' | 'em_atendimento' | 'aguardando_pagamento' | 'aguardando_limpeza' | 'indisponivel';

export type Pausa = { id: string; inicio: string; fim: string | null; motivo: string | null };
export type Ponto = { id: string; pessoaId: string; estado: 'ativo' | 'pausa' | 'encerrado'; entrada: string; entradaHora: string; saida: string | null; saidaHora: string | null; minutosTrabalhados: number; minutosPausa: number; pausas: Pausa[] };
export type PontoDia = { pessoaId: string; dia: string; estado: string; aberto: Ponto | null; pontos: Ponto[]; minutosTrabalhados: number; minutosPausa: number };

export type MesaSalao = {
  mesaId: string; numero: string; pisoId: string; setorId: string | null; capacidade: number; status: StatusMesa; versao: number;
  motivoBloqueio: string | null; sessaoId: string | null; juntaCom: string | null; alertas: string[]; icone: string | null;
  garcomId: string | null; garcomNome: string | null; qtdPessoas: number; minutos: number; abertaEm: string | null; reserva: unknown;
};

export type ItemLevar = { itemId: string; pedidoId: string; mesaId: string; mesaNumero: string; nome: string; foto: string | null; qtd: number; garcomId: string | null; desde: string | null; pegouEm: string | null; pegouNome: string | null; estado: string };
export type ItemCozinha = { id: string; pedidoId: string; produtoId: string; nome: string; foto: string | null; qtd: number; estado: string; estacaoId: string; obs: string | null; alergia: string | null; quemLeva: string | null; cliente: string | null; esperandoEntrada: boolean; esperandoGerente: boolean };
export type PedidoAprovar = { pedidoId: string; mesaId: string; mesaNumero: string; origem: string; criadoEm: string; escaladoPara: string | null; itens: ItemCozinha[] };
export type PedidosGarcom = { garcomId: string | null; paraLevar: ItemLevar[]; aCaminho: ItemLevar[]; aprovar: PedidoAprovar[]; naCozinha: number; retirada: ItemLevar[] };

export type Recado = { tipo: string; texto: string | null; para: string | null; nome: string | null; quando: string };
export type CartaoCozinha = {
  id: string; pedidoId: string; mesaId: string; mesaNumero: string; pessoas: number; criadoEm: string; coluna: 'novos' | 'preparando' | 'pronto'; faixa: string | null;
  itens: ItemCozinha[]; minutos: number; esperaMin: number; esperado: number; cor: 'verde' | 'amarelo' | 'vermelho'; esperandoEntrada: boolean; recados: Recado[];
};
export type Cozinha = { cartoes: CartaoCozinha[]; agora: string };

export type MesaResumo = { mesaId: string; contaPedidaEm: string | null; ultimoPedidoEm: string | null; limparDesde: string | null; limparGarcomId: string | null };
export type Chamado = { id: string; mesaId: string; tipo: string; motivo: string | null; pessoaNome: string | null; estado: string; garcomId: string | null; aCaminhoPor: string | null; aCaminhoMeu: boolean; criadoEm: string };
export type Colega = { pessoaId: string; nome: string; pausa: boolean; mesas: number };
export type Feitos = { total: number; mediaLevarSeg: number | null; mesasAtendidas: number; ultimos: { quando: string; texto: string }[] };
export type Solicitacao = { id: string; tipo: string; detalhe: string | null; estado: 'pendente' | 'aprovada' | 'recusada' | 'cancelada'; respondidaPor: string | null; criadoEm: string };
export type Resumo = { pessoaId: string | null; nome: string; papel: string; agora: string; mesas: MesaResumo[]; chamados: Chamado[]; colegas: Colega[]; feitos: Feitos; solicitacoes: Solicitacao[] };

export type Ponto2 = [number, number];
export type ElementoPlanta = { id: string; tipo: string; x?: number; y?: number; w?: number; h?: number; rot?: number; larg?: number; esp?: number; pontos?: Ponto2[]; nome?: string; cor?: string; texto?: string; tam?: number; principal?: boolean };
export type SetorPlanta = { id: string; nome: string; cor: string; poligono: Ponto2[] };
export type Piso = { id: string; nome: string; nivel: number; largura: number; altura: number; contorno: Ponto2[]; setores: SetorPlanta[]; elementos: ElementoPlanta[] };
export type CadeiraPlanta = { id: string; lado?: 'n' | 's' | 'l' | 'o'; pos?: number; ang?: number };
export type DesenhoMesa = { forma?: string; x: number; y: number; w: number; h: number; rot?: number; cadeiras?: CadeiraPlanta[] };
export type MesaPlanta = { mesaId: string; chave: string; numero: string; pisoId: string; setorId: string | null; capacidade: number; forma: string; status: StatusMesa; versao: number; desenho: DesenhoMesa | null };
export type Planta = { versaoPlanta: number; pisos: Piso[]; mesas: MesaPlanta[] };

/** Tudo que as telas leem, de uma vez. Guardado no aparelho para abrir sem internet. */
export type Retrato = { ponto: PontoDia | null; salao: MesaSalao[]; pedidos: PedidosGarcom; cozinha: CartaoCozinha[]; resumo: Resumo; lidoEm: number };

export type Comando = { familia: 'sessoes' | 'pedidos' | 'cozinha'; rota: string; corpo: Record<string, unknown> };
