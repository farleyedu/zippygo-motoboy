// No navegador, soltar um arrasto também dispara o clique do que está embaixo. Este gancho engole esse clique.
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';

export function useSemCliqueAoArrastar() {
  const ref = useRef<View>(null), arrastou = useRef(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = ref.current as unknown as HTMLElement | null;
    const engolir = (e: Event) => { if (Date.now() - arrastou.current < 350) { e.stopPropagation(); e.preventDefault(); } };
    el?.addEventListener('click', engolir, true);
    return () => el?.removeEventListener('click', engolir, true);
  }, []);
  return { ref, marcar: () => { arrastou.current = Date.now(); } };
}
