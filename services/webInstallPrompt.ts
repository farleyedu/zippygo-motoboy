/** Instalação do PWA no Android/Chrome: guarda o `beforeinstallprompt` e deixa a tela chamar `prompt()`. */
export type InstallEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
type Listener = () => void;

let deferred: InstallEvent | null = null;
let started = false;
const listeners = new Set<Listener>();
const notify = () => listeners.forEach(l => l());

export function initWebInstallPrompt(target: Pick<Window, 'addEventListener'> | undefined = typeof window === 'undefined' ? undefined : window) {
  if (started || !target) return;
  started = true;
  target.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferred = event as InstallEvent; notify(); });
  target.addEventListener('appinstalled', () => { deferred = null; notify(); });
}

export const hasInstallPrompt = () => deferred !== null;
export function subscribeInstallPrompt(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Só o Chrome permite um uso por evento: depois de chamar, o evento é descartado. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  deferred = null; notify();
  try { await event.prompt(); return true; } catch { return false; }
}

export function resetInstallPromptForTests() { deferred = null; started = false; listeners.clear(); }
