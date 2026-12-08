// Pontos de ligação para os próximos prompts: P13 (mesa, lançar) e P17 (conta, ganhos) registram aqui, sem mexer nas abas.
import type { ComponentType } from 'react';
import type { MesaSalao } from './tipos';

type Extensoes = {
  /** P13: abre a mesa de verdade. Sem registro, abre o resumo da mesa do P12. */
  abrirMesa?: (mesaId: string) => void;
  /** P17: abre a conta da mesa. Sem registro, abre o resumo da mesa. */
  abrirConta?: (mesaId: string) => void;
  /** P13: "Mais uma rodada". Sem registro o botão não aparece. */
  rodada?: (mesa: MesaSalao) => void;
  /** P17: "Quanto ganhei hoje", dinheiro com você, avaliações e metas, dentro de Eu. */
  BlocoEu?: ComponentType;
};
export const extensoes: Extensoes = {};
export function registrarExtensao(e: Partial<Extensoes>): void { Object.assign(extensoes, e); }
