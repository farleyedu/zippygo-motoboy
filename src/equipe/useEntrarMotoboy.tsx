// Abre o modo Motoboy com o login de sempre (clientApp 'motoboy'), incluindo o aviso de sessão em outro aparelho.
import React, { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { SessionReplacementDialog } from '../ui/SessionReplacementDialog';
import { useEquipe } from './EquipeContext';

export function useEntrarMotoboy() {
  const auth = useAuth(), equipe = useEquipe(), router = useRouter();
  const [sessaoAtiva, setSessaoAtiva] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const andando = useRef(false);

  const entrar = async (confirmado = false) => {
    if (andando.current) return;
    const c = equipe.credenciaisMotoboy();
    if (!c) { router.replace('/(auth)/login'); return; }
    andando.current = true; setOcupado(true); setErro('');
    try {
      const r = await auth.signIn(c.email, c.senha, c.remember, confirmado ? sessaoAtiva ?? undefined : undefined);
      if (r.requiresSessionConfirmation && r.activeSessionId) {
        setSessaoAtiva(r.activeSessionId);
        if (confirmado) setErro('A sessão ativa mudou. Confira o aviso e confirme novamente.');
        return;
      }
      if (!r.success) { setErro(r.error || 'Não foi possível entrar. Tente novamente.'); return; }
      setSessaoAtiva(null);
      await equipe.confirmarMotoboy();
      router.replace(r.requiresEstablishmentSelection ? '/selecionarRestaurante' : '/');
    } catch {
      setErro('Não foi possível entrar. Confira sua conexão e tente novamente.');
    } finally { andando.current = false; setOcupado(false); }
  };

  const dialogo = <SessionReplacementDialog visible={!!sessaoAtiva} busy={ocupado} error={erro}
    onCancel={() => { setSessaoAtiva(null); setErro(''); }} onContinue={() => void entrar(true)} />;
  return { entrar, ocupado, erro, dialogo };
}
