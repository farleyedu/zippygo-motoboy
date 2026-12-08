// As telas do motoboy moram em app/(motoboy)/, um grupo que não muda o endereço (/mapa continua /mapa).
// O grupo aparece em useSegments(); quem compara o nome da tela usa telaAtual para ignorá-lo.
export const GRUPO_MOTOBOY = '(motoboy)';

export function telaAtual(segments: readonly string[]): string {
  const [primeiro, segundo] = segments;
  if (primeiro === GRUPO_MOTOBOY) return String(segundo || 'index');
  return String(primeiro || 'index');
}
