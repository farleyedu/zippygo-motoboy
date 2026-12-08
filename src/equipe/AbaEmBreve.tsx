// Aba do garçom ainda vazia: título, uma frase e o nome da loja. P12 e P13 trocam pelo conteúdo real.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useEquipe } from './EquipeContext';
import { Screen } from '../ui/Kit';
import { useZippyTheme } from '../ui/theme';

export const COR_GARCOM = '#FF7A00';

export function AbaEmBreve({ titulo, texto, icone: Icone }: { titulo: string; texto: string; icone: LucideIcon }) {
  const { colors } = useZippyTheme(), equipe = useEquipe();
  return <Screen>
    <Text style={[s.loja, { color: colors.muted }]}>{(equipe.garcom?.loja.nome || '').toUpperCase()} · GARÇOM</Text>
    <Text accessibilityRole="header" style={[s.titulo, { color: colors.ink }]}>{titulo}</Text>
    <View style={[s.vazio, { borderColor: colors.line, backgroundColor: colors.card }]}>
      <View style={[s.ic, { backgroundColor: COR_GARCOM + '1f' }]}><Icone size={28} color={COR_GARCOM} /></View>
      <Text style={[s.texto, { color: colors.muted }]}>{texto}</Text>
    </View>
  </Screen>;
}

const s = StyleSheet.create({
  loja: { fontFamily: 'ManropeExtraBold', fontSize: 10, letterSpacing: .8 },
  titulo: { fontFamily: 'ManropeExtraBold', fontSize: 22, letterSpacing: -.6, marginTop: 6, marginBottom: 18 },
  vazio: { alignItems: 'center', gap: 12, padding: 24, borderRadius: 18, borderWidth: 1 },
  ic: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  texto: { fontFamily: 'Manrope', fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
