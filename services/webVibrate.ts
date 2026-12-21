/** Vibração no web (Chrome/Android). Sem suporte (iPhone), não faz nada e não dá erro. */
export type VibrateTarget = { vibrate?: (pattern: number | number[]) => boolean };

export function vibrateWeb(pattern: number | number[], target?: VibrateTarget): boolean {
  try {
    const nav = target ?? (typeof navigator !== 'undefined' ? (navigator as VibrateTarget) : undefined);
    return typeof nav?.vibrate === 'function' ? nav.vibrate(pattern) : false;
  } catch { return false; }
}

/** Padrões curtos para o toque de confirmação e para o chat. */
export const WEB_VIBRATION = {
  tick: 8, arm: 20, done: [30, 40, 60],
  light: 10, medium: 20, heavy: 35, warning: [40, 50, 40],
} satisfies Record<string, number | number[]>;
