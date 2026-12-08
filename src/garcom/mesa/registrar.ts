// P13 assume a mesa aberta e "Mais uma rodada" nos pontos de ligação do P12.
import { router, type Href } from 'expo-router';
import { registrarExtensao } from '../extensoes';

export const irParaMesa = (id: string) => router.navigate({ pathname: '/(garcom)/mesa/[id]', params: { id } } as unknown as Href);
export const irParaLancar = (mesa: string, o: { rodada?: boolean; pessoa?: string } = {}) =>
  router.navigate({ pathname: '/(garcom)/lancar', params: { mesa, rodada: o.rodada ? '1' : '', pessoa: o.pessoa ?? '' } });

registrarExtensao({ abrirMesa: irParaMesa, rodada: m => irParaLancar(m.mesaId, { rodada: true }) });
