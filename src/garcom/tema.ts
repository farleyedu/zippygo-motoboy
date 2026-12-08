// Cores do app do garçom: os tokens --zp-* e --zm-* do protótipo, claro e escuro.
import { useZippyTheme } from '../ui/theme';
import type { StatusMesa } from './tipos';

const CLARO = {
  bg: '#eef1f4', sf: '#ffffff', rs: '#f6f8fa', ink: '#101820', mu: '#5e6b79', ln: 'rgba(16,24,32,.08)', ac: '#ff7a00', acInk: '#b04f00', badInk: '#c81e45', warnInk: '#8a5a00', okInk: '#047a4c',
  onAc: '#1c1000', okBg: 'rgba(18,183,106,.12)', warnBg: 'rgba(245,179,1,.16)', badBg: 'rgba(229,48,79,.11)', infoBg: 'rgba(59,130,246,.11)', acBg: 'rgba(255,122,0,.12)', hover: 'rgba(16,24,32,.045)',
  infoInk: '#1d5fd1', piso: '#fbfaf7', parede: '#2b333d', mesa: '#ffffff', mesaBorda: '#c9d0d8', cadeira: '#d5dbe2', balcao: '#8a6446', plFundo: '#e4e8ed', plTexto: '#3b4652', sombra: '0 1px 2px rgba(16,24,32,.06)',
};
const ESCURO: typeof CLARO = {
  bg: '#0b0f14', sf: '#121820', rs: '#18202a', ink: '#e7edf3', mu: '#9aa7b5', ln: 'rgba(255,255,255,.07)', ac: '#ff8a1f', acInk: '#ffa552', badInk: '#ff6b88', warnInk: '#f2bb4d', okInk: '#3ddc97',
  onAc: '#1c1000', okBg: 'rgba(61,220,151,.13)', warnBg: 'rgba(242,187,77,.15)', badBg: 'rgba(255,107,136,.14)', infoBg: 'rgba(96,165,250,.14)', acBg: 'rgba(255,138,31,.15)', hover: 'rgba(255,255,255,.05)',
  infoInk: '#7fb0ff', piso: '#161d26', parede: '#c9d2dc', mesa: '#222c38', mesaBorda: '#3a4757', cadeira: '#313d4b', balcao: '#6b4c37', plFundo: '#080b0f', plTexto: '#b6c2ce', sombra: 'none',
};
export type Cores = typeof CLARO;
export function useCores() {
  const { dark, reducedMotion, setPreference } = useZippyTheme();
  return { c: dark ? ESCURO : CLARO, dark, reduz: reducedMotion, trocarTema: () => void setPreference('dark', !dark) };
}

export const COR = { ok: '#12b76a', warn: '#f5b301', bad: '#e5304f', info: '#3b82f6', ac: '#ff7a00' };
export const COR_STATUS: Record<StatusMesa, string> = {
  livre: '#12b76a', reservada: '#8b5cf6', ocupada: '#3b82f6', em_atendimento: '#0ea5b7', aguardando_pagamento: '#f5b301', aguardando_limpeza: '#b07a3c', indisponivel: '#8592a0',
};
export const NOME_STATUS: Record<StatusMesa, string> = {
  livre: 'Livre', reservada: 'Reservada', ocupada: 'Ocupada', em_atendimento: 'Em atendimento', aguardando_pagamento: 'Esperando pagar', aguardando_limpeza: 'Esperando limpeza', indisponivel: 'Indisponível',
};
export const F = { n: 'Manrope', x: 'ManropeExtraBold' };
