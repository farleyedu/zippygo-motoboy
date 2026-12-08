// Entrada do app: quem está no modo Garçom vai para as abas dele; o resto é a casa do motoboy, como sempre.
import React from 'react';
import { Redirect } from 'expo-router';
import HomeScreen from '../src/ui/HomeScreen';
import { useEquipe } from '../src/equipe/EquipeContext';
import { Feedback, Screen } from '../src/ui/Kit';

export default function Inicio() {
  const equipe = useEquipe();
  if (equipe.carregando) return <Screen><Feedback title="Conferindo seu acesso" loading /></Screen>;
  if (equipe.modo === 'garcom' && equipe.garcom) return <Redirect href="/(garcom)/agora" />;
  return <HomeScreen />;
}
