// Tempo real do garçom: o DeliveryHub só avisa que algo mudou; quem ouve relê. Sem hub, o polling de 15 s segura.
import { HttpTransportType, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { API_CONFIG } from '../../config/apiConfig';

export const EVENTOS = ['mesas.mesa.mudou', 'mesas.salao.mudou', 'mesas.cozinha.mudou', 'mesas.pendencias.mudou', 'mesas.aviso', 'mesas.solicitacao.mudou', 'mesas.config.mudou', 'equipe.ponto.mudou'] as const;
export type EventoMesas = typeof EVENTOS[number];

/** O aviso de prato pronto, chamado e pedido vem com o garçom; cada app só reage ao que é dele. */
export function ligarTempoReal(o: { token: () => string; mudou: (evento: EventoMesas) => void; conectado: (sim: boolean) => void }): () => void {
  let parado = false, tentativas = 0, espera: ReturnType<typeof setTimeout> | undefined;
  const hub = new HubConnectionBuilder()
    .withUrl(`${API_CONFIG.BASE_URL.replace(/\/api\/?$/, '')}/hubs/delivery`, { accessTokenFactory: o.token, transport: HttpTransportType.WebSockets, skipNegotiation: true })
    .withAutomaticReconnect([0, 2000, 10000, 30000]).configureLogging(LogLevel.None).build();
  for (const e of EVENTOS) hub.on(e, () => o.mudou(e));
  const denovo = () => {
    if (parado || espera) return;
    espera = setTimeout(() => { espera = undefined; void ligar(); }, Math.min(60000, 5000 * 2 ** Math.min(tentativas++, 4)) * (.8 + Math.random() * .4));
  };
  const ligar = async () => {
    try { await hub.start(); if (parado) { await hub.stop(); return; } tentativas = 0; o.conectado(true); }
    catch { o.conectado(false); denovo(); }
  };
  hub.onreconnecting(() => o.conectado(false));
  hub.onreconnected(() => { o.conectado(true); o.mudou('mesas.mesa.mudou'); });
  hub.onclose(() => { o.conectado(false); denovo(); });
  void ligar();
  return () => { parado = true; if (espera) clearTimeout(espera); void hub.stop().catch(() => {}); };
}
