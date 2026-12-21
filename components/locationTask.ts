import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import { getTrackingMode, maintainOperationalPresence, sendLocation } from '../services/trackingService';
import { hasLocationDisclosureConsent } from '../services/locationDisclosureConsent';
import { stopBackgroundLocation } from '../services/backgroundLocationLifecycle';

const LOCATION_TASK_NAME = 'background-location-task';
const TASK_DEADLINE_MS = 25000;

TaskManager.defineTask(
  LOCATION_TASK_NAME,
  async ({ data, error }: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
    // Uma tarefa restaurada pelo Android após atualizar o app também precisa
    // conferir a versão e o dono do consentimento antes de transmitir dados.
    if (!(await hasLocationDisclosureConsent())) { await stopBackgroundLocation(); return; }
    if (error) {
      console.error('[TASK] Erro:', error);
      return;
    }

    const locations = data?.locations;
    if (!locations?.length) {
      return;
    }

    const location = locations[locations.length - 1];
    const trackingMode = await getTrackingMode();
    // Cada serviço confere o contexto operacional. GPS e presença não precisam
    // esperar um ao outro; o backend valida sessão/epoch/TTL em ambos.
    // Prazo máximo: com a rede congelada pelo sistema, a chamada pode não terminar. A
    // tarefa devolve o controle ao Android e a posição segue salva na fila local.
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        Promise.allSettled([maintainOperationalPresence(), sendLocation(location, trackingMode)]),
        new Promise<void>(resolve => { deadline = setTimeout(resolve, TASK_DEADLINE_MS); }),
      ]);
    } finally {
      if (deadline) clearTimeout(deadline);
    }

    // A API V2 controla as etapas da entrega; a tarefa renova presença e envia GPS.
  },
);
