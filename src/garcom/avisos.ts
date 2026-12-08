// Vibração por tipo, canais do Android e registro do aparelho no servidor (push do prato pronto, chamado, pedido e conta).
import { Platform, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { expoGo } from '../../services/expoGo';
import { requestWebNotificationPermission, webNotificationPermission, webPushSupported } from '../../services/webOfferPush';
import type { ApiGarcom } from './api';
import type { TipoAviso } from './regras';

export const VIBRACAO: Record<TipoAviso, { rotulo: string; texto: string; padrao: number[] }> = {
  pronto: { rotulo: 'Prato pronto', texto: '2 curtas', padrao: [110, 90, 110] },
  chamado: { rotulo: 'Cliente chamou', texto: '1 longa', padrao: [650] },
  pedido: { rotulo: 'Pedido do celular', texto: '3 curtas', padrao: [110, 80, 110, 80, 110] },
};
export const TIPOS_AVISO = Object.keys(VIBRACAO) as TipoAviso[];

export type Ajustes = { letra: 'normal' | 'grande'; canhoto: boolean; vibracao: Record<TipoAviso, boolean> };
export const AJUSTES_PADRAO: Ajustes = { letra: 'normal', canhoto: false, vibracao: { pronto: true, chamado: true, pedido: true } };

export function lerAjustes(bruto: string | null): Ajustes {
  try {
    const a = JSON.parse(bruto ?? '{}') as Partial<Ajustes>;
    return {
      letra: a.letra === 'grande' ? 'grande' : 'normal', canhoto: a.canhoto === true,
      vibracao: Object.fromEntries(TIPOS_AVISO.map(t => [t, a.vibracao?.[t] !== false])) as Ajustes['vibracao'],
    };
  } catch { return AJUSTES_PADRAO; }
}
const K_AJUSTES = 'zippygo.garcom.ajustes.v1';
export const carregarAjustes = async () => lerAjustes(await AsyncStorage.getItem(K_AJUSTES).catch(() => null));
export const gravarAjustes = (a: Ajustes) => AsyncStorage.setItem(K_AJUSTES, JSON.stringify(a)).catch(() => {});

/** Curta de toque (bater o ponto, marcar) e a própria de cada aviso. */
export function vibrar(padrao: number | number[] = 14): void {
  try {
    if (Platform.OS === 'web') { if (typeof navigator !== 'undefined') navigator.vibrate?.(padrao); return; }
    // Android: o primeiro número é a espera antes de começar.
    Vibration.vibrate(Array.isArray(padrao) ? [0, ...padrao] : padrao);
  } catch { /* aparelho sem vibração */ }
}

export const canal = (tipo: TipoAviso | 'geral', vibra: boolean) => `garcom-${tipo}-${vibra ? 'vibra' : 'quieto'}-v1`;

/** Um canal por tipo, com e sem vibração: no Android o padrão de vibração é do canal, não do aviso. */
export async function criarCanais(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const tipo of [...TIPOS_AVISO, 'geral' as const]) for (const vibra of [true, false]) {
    const v = tipo === 'geral' ? { rotulo: 'Contas e autorizações', padrao: [110] } : VIBRACAO[tipo];
    await Notifications.setNotificationChannelAsync(canal(tipo, vibra), {
      name: vibra ? v.rotulo : `${v.rotulo} (sem vibrar)`, importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: vibra, vibrationPattern: vibra ? [0, ...v.padrao] : undefined, lightColor: '#FF7A00', bypassDnd: false,
    });
  }
}

export type SituacaoAvisos = 'ligado' | 'pedir' | 'bloqueado' | 'sem_suporte' | 'sem_servidor';

/** O que o aparelho já permitiu, sem perguntar nada. */
export async function permissao(): Promise<SituacaoAvisos> {
  if (Platform.OS === 'web') {
    if (!webPushSupported()) return 'sem_suporte';
    const p = webNotificationPermission();
    return p.granted ? 'ligado' : p.canAskAgain ? 'pedir' : 'bloqueado';
  }
  if (expoGo) return 'sem_suporte';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'ligado' : p.canAskAgain ? 'pedir' : 'bloqueado';
}

/** Pergunta ao sistema. Chame direto do toque (o navegador exige). */
export async function pedirPermissao(): Promise<SituacaoAvisos> {
  if (Platform.OS === 'web') {
    const r = await requestWebNotificationPermission();
    return r === 'granted' ? 'ligado' : r === 'unsupported' ? 'sem_suporte' : r === 'blocked' ? 'bloqueado' : 'pedir';
  }
  if (expoGo) return 'sem_suporte';
  await criarCanais();
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
  return p.granted ? 'ligado' : p.canAskAgain ? 'pedir' : 'bloqueado';
}

const PROJETO_EXPO = 'fcf691e3-47a6-446f-9e6a-5c2bcf7ee6c7';
let registrado: { token?: string; endpoint?: string } | null = null, ultimo = '';

type ConfigPush = { configurado: boolean; chavePublica: string | null };

/** Registra este aparelho para a pessoa. Repetir sem mudança não chama o servidor. */
export async function registrarAparelho(api: ApiGarcom, pessoa: string, ajustes: Ajustes): Promise<SituacaoAvisos> {
  const situacao = await permissao();
  if (situacao !== 'ligado') return situacao;
  const semVibrar = TIPOS_AVISO.filter(t => !ajustes.vibracao[t]);
  if (Platform.OS === 'web') {
    const cfg = await api.chamar<ConfigPush>('GET', '/v2/mesas/garcom/push/configuracao');
    if (!cfg.configurado || !cfg.chavePublica) return 'sem_servidor';
    const inscricao = await inscreverWeb(cfg.chavePublica);
    const corpo = { ...(inscricao.toJSON() as { endpoint: string; keys: Record<string, string> }), semVibrar };
    const marca = JSON.stringify([pessoa, corpo]);
    if (marca !== ultimo) { await api.chamar('PUT', '/v2/mesas/garcom/push', corpo); ultimo = marca; }
    registrado = { endpoint: inscricao.endpoint };
    (await navigator.serviceWorker.ready).active?.postMessage({ type: 'garcom-session', pessoaId: pessoa });
    return 'ligado';
  }
  await criarCanais();
  const token = registrado?.token ?? (await Notifications.getExpoPushTokenAsync({ projectId: PROJETO_EXPO })).data;
  const marca = JSON.stringify([pessoa, token, semVibrar]);
  if (marca !== ultimo) { await api.chamar('PUT', '/v2/mesas/garcom/push', { token, semVibrar }); ultimo = marca; }
  registrado = { token };
  return 'ligado';
}

async function inscreverWeb(chavePublica: string): Promise<PushSubscription> {
  const registro = await navigator.serviceWorker.register('/offer-push-sw.js', { scope: '/' });
  if (!registro.active) await navigator.serviceWorker.ready;
  const base = chavePublica.replace(/-/g, '+').replace(/_/g, '/');
  const chave = Uint8Array.from(atob(base.padEnd(Math.ceil(base.length / 4) * 4, '=')), c => c.charCodeAt(0));
  // A inscrição é do navegador e vale para os dois modos: só refaz se a chave do servidor mudou.
  const atual = await registro.pushManager.getSubscription();
  const anterior = atual?.options.applicationServerKey ? new Uint8Array(atual.options.applicationServerKey) : null;
  if (atual && anterior && anterior.length === chave.length && anterior.every((v, i) => v === chave[i])) return atual;
  if (atual) await atual.unsubscribe();
  return registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
}

/** Ao sair ou trocar de modo: este aparelho para de receber avisos do garçom. Melhor esforço (o servidor também exige ponto aberto). */
export async function esquecerAparelho(api: ApiGarcom): Promise<void> {
  const r = registrado; registrado = null; ultimo = '';
  if (Platform.OS === 'web' && webPushSupported()) {
    try { (await navigator.serviceWorker.getRegistration('/'))?.active?.postMessage({ type: 'garcom-session', pessoaId: null }); } catch { /* sem service worker */ }
  }
  if (r) await api.chamar('POST', '/v2/mesas/garcom/push/sair', r).catch(() => {});
}
