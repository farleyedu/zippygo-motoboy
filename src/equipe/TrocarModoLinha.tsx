// Linha "Trabalhar como …" em "Eu": só aparece para quem tem as duas funções.
import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Repeat } from 'lucide-react-native';
import { MenuRow } from '../ui/AccountKit';
import { Surface } from '../ui/Kit';
import { useEquipe } from './EquipeContext';
import { Modo, outroModo, ROTULO_MODO } from './modos';

export function TrocarModoLinha({ atual, last }: { atual: Modo; last?: boolean }) {
  const equipe = useEquipe(), router = useRouter();
  if (!equipe.modos.includes('motoboy') || !equipe.modos.includes('garcom')) return null;
  const para = outroModo(atual);
  return <MenuRow icon={Repeat} title={`Trabalhar como ${ROTULO_MODO[para]}`} subtitle="Para quem faz mesa e entrega" last={last}
    onPress={() => router.push({ pathname: '/modo', params: { para } })} />;
}

/** Mesma linha num cartão próprio, para telas que não têm uma lista onde encaixar. */
export function TrocarModoCartao({ atual }: { atual: Modo }) {
  const equipe = useEquipe();
  if (!equipe.modos.includes('motoboy') || !equipe.modos.includes('garcom')) return null;
  return <View style={{ marginTop: 20 }}><Surface><TrocarModoLinha atual={atual} last /></Surface></View>;
}
