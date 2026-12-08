// Avisos por modo: cada modo tem o seu canal. Ao trocar de modo, os avisos do outro param.
// Os avisos de hoje (oferta, chat) são do motoboy; os do garçom chegam com data.modo = 'garcom' (canais em src/garcom/avisos.ts).
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Modo } from './modos';

let ativo: Modo | null = null;
/** Modo em uso agora; o filtro de avisos do layout raiz lê daqui. null = ainda não decidido (vale motoboy). */
export function modoAtivo(): Modo | null { return ativo; }

export function avisoDoModo(data: unknown): Modo {
  return data && typeof data === 'object' && (data as { modo?: unknown }).modo === 'garcom' ? 'garcom' : 'motoboy';
}

/** Mostra o aviso só se ele é do modo em uso. */
export function avisoPermitido(data: unknown, modo: Modo | null): boolean {
  return avisoDoModo(data) === (modo ?? 'motoboy');
}

export const AVISO_ESCONDIDO = { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldSetBadge: false, shouldPlaySound: false } as const;

/** Chamado a cada troca de modo (entrar, trocar, sair). */
export async function aplicarModoNosAvisos(novo: Modo | null): Promise<void> {
  const anterior = ativo;
  ativo = novo;
  if (Platform.OS === 'web' || anterior === novo) return;
  try {
    if (anterior) {
      // Some com o que o outro modo deixou na bandeja e com avisos locais agendados (ex.: oferta do motoboy).
      await Notifications.dismissAllNotificationsAsync();
      await Notifications.cancelAllScheduledNotificationsAsync();
    }
  } catch { /* aviso é melhor esforço: a troca de modo não depende dele */ }
}
