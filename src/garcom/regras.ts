// Regras do app do garçom (P12): o que é tarefa, a ordem, as cores do tempo e as sugestões. Puras: sem React e sem rede.
import type { Chamado, Comando, ItemLevar, MesaSalao, PedidoAprovar, Planta, Retrato, StatusMesa } from './tipos';

export type TipoTarefa = 'chamado' | 'aprovar' | 'entregar' | 'conta' | 'limpeza' | 'sem_pedido';
export type Grupo = 'levar' | 'chamado' | 'conta' | 'aprovar' | 'outras';
export type CorTempo = 'verde' | 'amarelo' | 'vermelho';

export type Tarefa = {
  id: string; tipo: TipoTarefa; grupo: Grupo; mesaId: string; mesaNumero: string; desde: number; min: number; cor: CorTempo;
  /** 3 = atrasado · 2 = cliente esperando · 1 = prato esfriando · 0 = o resto */
  urg: 0 | 1 | 2 | 3;
  nota: number; esfriando: number; meu: boolean; adiadaAte: number;
  levar?: ItemLevar[]; aCaminho?: boolean; pedido?: PedidoAprovar; chamado?: Chamado; versaoMesa: number; jaPediu?: boolean;
};

export type AcaoTarefa = {
  rotulo: string; curto: string; cor: string; icone: 'check' | 'prato' | 'sino' | 'conta' | 'vassoura' | 'pedidos';
  /** comando direto, com desfazer */
  comando?: Comando; mensagem?: string; semDesfazer?: boolean;
  /** abre outra tela em vez de mandar comando */
  abre?: 'mesa' | 'lancar';
};

export const ABERTAS: readonly StatusMesa[] = ['ocupada', 'em_atendimento', 'aguardando_pagamento'];
export const aberta = (m: Pick<MesaSalao, 'status'>) => ABERTAS.includes(m.status);
export const primeiro = (n: string | null | undefined) => String(n ?? '').trim().split(/\s+/)[0] || '';
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export const TIPO: Record<TipoTarefa, { rotulo: string; cor: string }> = {
  chamado: { rotulo: 'Chamado', cor: '#e5304f' }, aprovar: { rotulo: 'Pedido do cliente', cor: '#ff7a00' },
  entregar: { rotulo: 'Pronto para levar', cor: '#12b76a' }, conta: { rotulo: 'Conta pedida', cor: '#f5b301' },
  limpeza: { rotulo: 'Mesa para limpar', cor: '#b07a3c' }, sem_pedido: { rotulo: 'Mesa sem pedir', cor: '#f5b301' },
};
const GRUPO: Partial<Record<TipoTarefa, Grupo>> = { entregar: 'levar', chamado: 'chamado', conta: 'conta', aprovar: 'aprovar' };
const PESO: Record<TipoTarefa, number> = { chamado: 5, aprovar: 4, entregar: 4, conta: 3, sem_pedido: 2, limpeza: 1 };
/** [amarelo, vermelho] em minutos. */
const LIMITE: Partial<Record<TipoTarefa, [number, number]>> = { entregar: [2, 4], chamado: [1, 3], aprovar: [2, 4], conta: [3, 6] };
const ESPERANDO: readonly TipoTarefa[] = ['chamado', 'aprovar', 'conta'];

export const corDoTempo = (tipo: TipoTarefa, min: number): CorTempo => {
  const [a, v] = LIMITE[tipo] ?? [5, 10];
  return min >= v ? 'vermelho' : min >= a ? 'amarelo' : 'verde';
};

export const ehMinha = (m: MesaSalao | undefined, eu: string | null) => !!m && (m.garcomId ? m.garcomId === eu : aberta(m));

/** Quem manda na tela: garçom vê o que é dele; gerente vê o salão inteiro. */
export const ehGerente = (r: Retrato | null) => r?.resumo.papel === 'gerente' || r?.resumo.papel === 'dono';

const quando = (iso: string | null | undefined, padrao: number) => { const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : padrao; };

export function tarefas(r: Retrato, agora: number, adiadas: Record<string, number> = {}, escondidas: ReadonlySet<string> = new Set()): Tarefa[] {
  const eu = r.resumo.pessoaId, todas = ehGerente(r);
  const mesa = new Map(r.salao.map(m => [m.mesaId, m])), horas = new Map(r.resumo.mesas.map(m => [m.mesaId, m]));
  const lista: Tarefa[] = [];
  const por = (id: string, tipo: TipoTarefa, mesaId: string, desde: number, extra: Partial<Tarefa> = {}) => {
    const m = mesa.get(mesaId);
    if (!m || escondidas.has(id)) return;
    const min = Math.max(0, (agora - desde) / 60000), cor = corDoTempo(tipo, min);
    const urg = cor === 'vermelho' ? 3 : ESPERANDO.includes(tipo) ? 2 : tipo === 'entregar' ? 1 : 0;
    const meu = extra.meu ?? ehMinha(m, eu);
    if (!meu && !todas) return;
    lista.push({
      id, tipo, grupo: GRUPO[tipo] ?? 'outras', mesaId, mesaNumero: m.numero, desde, min, cor, urg, versaoMesa: m.versao, esfriando: tipo === 'entregar' ? Math.min(1, min / 6) : 0,
      nota: urg * 100 + PESO[tipo] * 10 + Math.min(min, 30) * 1.4 + (meu ? 8 : 0), adiadaAte: (adiadas[id] ?? 0) > agora ? adiadas[id] : 0, ...extra, meu,
    });
  };

  for (const p of r.pedidos.aprovar) por('ap-' + p.pedidoId, 'aprovar', p.mesaId, quando(p.criadoEm, agora), { pedido: p, meu: p.escaladoPara ? p.escaladoPara === eu : undefined });
  // o servidor já separa o que o garçom leva do que o cliente busca: retirada nunca vira tarefa
  for (const [itens, aCaminho] of [[r.pedidos.paraLevar, false], [r.pedidos.aCaminho, true]] as const) {
    const porMesa = new Map<string, ItemLevar[]>();
    for (const i of itens) porMesa.set(i.mesaId, [...(porMesa.get(i.mesaId) ?? []), i]);
    porMesa.forEach((lev, mesaId) => por(`${aCaminho ? 'ca' : 'en'}-${mesaId}`, 'entregar', mesaId, Math.min(...lev.map(i => quando(i.desde, agora))),
      { levar: lev, aCaminho, meu: lev[0].garcomId ? lev[0].garcomId === eu : undefined }));
  }
  for (const c of r.resumo.chamados) por('ch-' + c.id, 'chamado', c.mesaId, quando(c.criadoEm, agora), { chamado: c, meu: c.garcomId ? c.garcomId === eu : undefined });
  for (const m of r.salao) {
    const h = horas.get(m.mesaId);
    if (m.juntaCom) continue;   // a mesa principal da junção responde por todas
    if (aberta(m) && m.alertas.includes('conta_pedida')) por('co-' + m.mesaId, 'conta', m.mesaId, quando(h?.contaPedidaEm, agora));
    if (m.status === 'aguardando_limpeza') por('li-' + m.mesaId, 'limpeza', m.mesaId, quando(h?.limparDesde, agora), { meu: !!eu && h?.limparGarcomId === eu });
    if (aberta(m) && m.alertas.includes('sem_pedido')) por('sp-' + m.mesaId, 'sem_pedido', m.mesaId, quando(h?.ultimoPedidoEm ?? m.abertaEm, agora), { jaPediu: !!h?.ultimoPedidoEm });
  }
  return lista.sort((a, b) => b.nota - a.nota);
}

export type Contagem = Record<Grupo, number> & { total: number };
export function contar(ts: readonly Tarefa[]): Contagem {
  const c: Contagem = { levar: 0, chamado: 0, conta: 0, aprovar: 0, outras: 0, total: ts.length };
  for (const t of ts) c[t.grupo]++;
  return c;
}

const itensCurto = (itens: readonly { nome: string; qtd: number }[]) =>
  itens.slice(0, 2).map(i => (i.qtd > 1 ? `${i.qtd}× ` : '') + i.nome).join(' · ') + (itens.length > 2 ? ` +${itens.length - 2}` : '');

export function oQue(t: Tarefa): string {
  if (t.tipo === 'entregar') return itensCurto(t.levar ?? []);
  if (t.tipo === 'aprovar') { const quem = primeiro(t.pedido?.itens.find(i => i.cliente)?.cliente); return (quem ? `${quem} pediu: ` : 'Pedido: ') + itensCurto(t.pedido?.itens ?? []); }
  if (t.tipo === 'chamado') return (t.chamado?.motivo || (t.chamado?.tipo === 'contestacao' ? 'Contestou a conta' : 'Chamar garçom')) + (t.chamado?.pessoaNome ? ` · ${primeiro(t.chamado.pessoaNome)}` : '');
  if (t.tipo === 'conta') return 'Pediram a conta';
  if (t.tipo === 'limpeza') return 'Os clientes foram embora. Limpar e liberar.';
  return t.jaPediu ? 'Faz tempo que a mesa não pede nada' : 'A mesa ainda não pediu nada';
}

/** "levar o prato da 7": entra na frase do "Aproveite o caminho". */
export function frase(t: Tarefa): string {
  const n = t.mesaNumero;
  switch (t.tipo) {
    case 'entregar': return (t.aCaminho ? 'entregar na ' : 'levar o prato da ') + n;
    case 'chamado': return 'atender a ' + n;
    case 'conta': return 'conta da ' + n;
    case 'aprovar': return 'pedido da ' + n;
    case 'limpeza': return 'limpar a ' + n;
    default: return 'passar na ' + n;
  }
}

const ids = (t: Tarefa) => (t.levar ?? []).map(i => i.itemId);

export function acaoDe(t: Tarefa): AcaoTarefa {
  const n = t.mesaNumero;
  switch (t.tipo) {
    case 'aprovar': return { rotulo: `Aprovar o pedido da mesa ${n}`, curto: 'Aprovar', cor: '#12b76a', icone: 'check', mensagem: `Aprovando o pedido da mesa ${n}`, comando: { familia: 'pedidos', rota: 'aprovar-pedido', corpo: { pedidoId: t.pedido!.pedidoId } } };
    case 'entregar': return t.aCaminho ? entregar(t) : { rotulo: `Levar para a mesa ${n}`, curto: 'Peguei', cor: '#12b76a', icone: 'prato', semDesfazer: true, mensagem: `A caminho da mesa ${n}`, comando: { familia: 'pedidos', rota: 'pegar-prato', corpo: { itemIds: ids(t) } } };
    case 'chamado': return { rotulo: `Atender a mesa ${n}`, curto: 'Atendido', cor: '#e5304f', icone: 'sino', mensagem: `Chamado da mesa ${n} atendido`, comando: { familia: 'sessoes', rota: 'atender-chamado', corpo: { chamadoId: t.chamado!.id } } };
    case 'conta': return { rotulo: `Abrir a conta da mesa ${n}`, curto: 'Abrir conta', cor: '#f5b301', icone: 'conta', abre: 'mesa' };
    case 'limpeza': return { rotulo: `Mesa ${n} limpa`, curto: 'Mesa limpa', cor: '#b07a3c', icone: 'vassoura', mensagem: `Mesa ${n} liberada`, comando: { familia: 'sessoes', rota: 'liberar-limpeza', corpo: { mesaId: t.mesaId, versaoMesa: t.versaoMesa } } };
    default: return { rotulo: 'Lançar pedido', curto: 'Lançar', cor: '#ff7a00', icone: 'pedidos', abre: 'lancar' };
  }
}

const entregar = (t: Tarefa): AcaoTarefa => ({ rotulo: `Entreguei na mesa ${t.mesaNumero}`, curto: 'Entreguei', cor: '#12b76a', icone: 'check', mensagem: `Entregue na mesa ${t.mesaNumero}`, comando: { familia: 'pedidos', rota: 'entregar', corpo: { itemIds: ids(t) } } });

/** Deslizar para a direita: o prato pronto já vai direto para "Entreguei"; o resto faz o mesmo do botão. */
export const acaoDeslizar = (t: Tarefa): AcaoTarefa => (t.tipo === 'entregar' ? entregar(t) : acaoDe(t));

/** "Passar para…": prato, chamado e pedido passam sozinhos; o resto passa a mesa inteira. */
export function passarPara(t: Tarefa, garcomId: string): { comando: Comando; titulo: string; texto: string; feito: (nome: string) => string } {
  const n = t.mesaNumero, so = 'A mesa continua sua.';
  if (t.tipo === 'entregar') return { titulo: `Quem leva o prato da ${n}?`, texto: `Só esse prato passa. ${so}`, feito: x => `Prato da ${n} com ${x}`, comando: { familia: 'pedidos', rota: 'passar-entrega', corpo: { itemIds: ids(t), garcomId } } };
  if (t.tipo === 'chamado') return { titulo: `Quem atende a mesa ${n}?`, texto: `Só esse chamado passa. ${so}`, feito: x => `Chamado da ${n} com ${x}`, comando: { familia: 'sessoes', rota: 'passar-chamado', corpo: { chamadoId: t.chamado!.id, garcomId } } };
  if (t.tipo === 'aprovar') return { titulo: `Quem aprova o pedido da ${n}?`, texto: `Só esse pedido passa. ${so}`, feito: x => `Pedido da ${n} com ${x}`, comando: { familia: 'pedidos', rota: 'escalar-aprovacao', corpo: { pedidoId: t.pedido!.pedidoId, paraId: garcomId } } };
  return { ...passarMesa(t.mesaId, n, t.versaoMesa, garcomId) };
}
export const passarMesa = (mesaId: string, numero: string, versaoMesa: number, garcomId: string) => ({
  titulo: `Passar a mesa ${numero}`, texto: 'A mesa inteira vai para o colega, que é avisado.', feito: (x: string) => `Mesa ${numero} passou para ${x}`,
  comando: { familia: 'sessoes', rota: 'atender-mesa', corpo: { mesaId, versaoMesa, garcomId } } as Comando,
});

/* ---------- áreas ---------- */

/** Nome da área da mesa (ou do andar, se a mesa não está em nenhuma). */
export function nomeDaArea(planta: Planta | null, m: Pick<MesaSalao, 'pisoId' | 'setorId'>): string {
  const piso = planta?.pisos.find(p => p.id === m.pisoId);
  return piso?.setores?.find(s => s.id === m.setorId)?.nome || piso?.nome || '';
}
/** A Equipe não guarda a área do garçom: a área dele é onde estão as mesas dele agora. */
export function minhasAreas(salao: readonly MesaSalao[], eu: string | null): Set<string> {
  const s = new Set<string>();
  for (const m of salao) if (eu && m.garcomId === eu && m.setorId) s.add(`${m.pisoId}|${m.setorId}`);
  return s;
}
export const naArea = (m: MesaSalao, areas: ReadonlySet<string>) => areas.has(`${m.pisoId}|${m.setorId}`);
export const noSetor = (s: string) => (/a$/i.test(s) ? 'Na ' : 'No ') + s;

/** "Aproveite o caminho": a área com mais coisas para fazer (2 ou 3). */
export function aproveite(ts: readonly Tarefa[], area: (mesaId: string) => string): { area: string; lista: Tarefa[]; lote: Tarefa[] } | null {
  const por = new Map<string, Tarefa[]>();
  for (const t of ts) { const a = area(t.mesaId); if (!t.adiadaAte && a) por.set(a, [...(por.get(a) ?? []), t]); }
  let melhor: { area: string; lista: Tarefa[] } | null = null;
  por.forEach((todas, a) => {
    const lista = todas.slice(0, 3);
    if (lista.length >= 2 && (!melhor || lista.length > melhor.lista.length || (lista.length === melhor.lista.length && lista[0].nota > melhor.lista[0].nota))) melhor = { area: a, lista };
  });
  if (!melhor) return null;
  const { area: a, lista } = melhor as { area: string; lista: Tarefa[] };
  // aprovar pede olho: fica fora do "Fazer as 3"
  return { area: a, lista, lote: lista.filter(t => t.tipo !== 'aprovar' && !!acaoDe(t).comando) };
}

/* ---------- mesas ---------- */

export type Necessidade = { k: 'chamado' | 'entregar' | 'conta' | 'aprovar' | 'outro' | 'ok'; texto: string; n: number };
const NECESSIDADE: [Necessidade['k'], string][] = [['chamado', 'Cliente chamou'], ['entregar', 'Prato pronto'], ['conta', 'Pediu a conta'], ['aprovar', 'Pedido do cliente']];
export function precisa(mesaId: string, ts: readonly Tarefa[]): Necessidade {
  const l = ts.filter(t => t.mesaId === mesaId);
  for (const [k, texto] of NECESSIDADE) if (l.some(t => t.tipo === k)) return { k, texto, n: l.length };
  return l.length ? { k: 'outro', texto: 'Precisa de você', n: l.length } : { k: 'ok', texto: 'Em dia', n: 0 };
}

export function minhasMesas(salao: readonly MesaSalao[], eu: string | null): MesaSalao[] {
  return salao.filter(m => !!eu && m.garcomId === eu && aberta(m) && !m.juntaCom);
}

/** "Chegou cliente": a melhor mesa livre — na área dele, com lugares certos e sem reserva. */
export function sugerirMesas(salao: readonly MesaSalao[], pessoas: number, areas: ReadonlySet<string>): MesaSalao[] {
  const nota = (m: MesaSalao) => (naArea(m, areas) ? 0 : 1000) + (m.capacidade - pessoas) * 10 + (m.capacidade - pessoas > 4 ? 60 : 0) + (Number(m.numero) || 0) / 100;
  return salao.filter(m => m.status === 'livre' && m.capacidade >= pessoas && !m.juntaCom && !m.reserva && !m.alertas.includes('reserva_chegando')).sort((a, b) => nota(a) - nota(b));
}

export type PilulaSalao = { k: string; tom: 'ok' | 'ruim' | 'aviso' | 'info'; icone: 'prato' | 'sino' | 'conta' | 'cadeira'; texto: string; mesaId?: string };
/** Faixa "Para você" do Salão: só o que existir, o mais urgente primeiro. Nada de consumo nem venda. */
export function paraVoce(ts: readonly Tarefa[], salao: readonly MesaSalao[], areas: ReadonlySet<string>): PilulaSalao[] {
  const l: PilulaSalao[] = [];
  for (const t of ts) {
    if (t.tipo === 'entregar' && !t.aCaminho) l.push({ k: t.id, tom: 'ok', icone: 'prato', mesaId: t.mesaId, texto: `Mesa ${t.mesaNumero}: ${(t.levar?.length ?? 1) === 1 ? 'prato pronto' : 'pratos prontos'}` });
    else if (t.tipo === 'chamado') l.push({ k: t.id, tom: 'ruim', icone: 'sino', mesaId: t.mesaId, texto: `Mesa ${t.mesaNumero} chamou` });
    else if (t.tipo === 'conta') l.push({ k: t.id, tom: 'aviso', icone: 'conta', mesaId: t.mesaId, texto: `Mesa ${t.mesaNumero} pediu a conta` });
  }
  const livres = salao.filter(m => m.status === 'livre' && naArea(m, areas)).length;
  if (livres) l.push({ k: 'livres', tom: 'info', icone: 'cadeira', texto: `${plural(livres, 'livre', 'livres')} na sua área` });
  return l;
}

/* ---------- tempo ---------- */

/** 1,67 min → "1min40" · 0,5 → "30s" · 75 → "1h15". */
export function durCurta(min: number | null | undefined): string {
  if (min == null) return '—';
  const s = Math.round(min * 60);
  if (s < 60) return `${s}s`;
  if (s < 3600) { const m = Math.floor(s / 60), r = s % 60; return `${m}min${r ? String(r).padStart(2, '0') : ''}`; }
  const t = Math.round(s / 60);
  return `${Math.floor(t / 60)}h${String(t % 60).padStart(2, '0')}`;
}
export const dur = (min: number) => (min < 60 ? `${Math.max(0, Math.round(min))} min` : `${Math.floor(Math.round(min) / 60)}h${String(Math.round(min) % 60).padStart(2, '0')}`);
export const haQuanto = (min: number) => (min < 1 ? 'agora' : `há ${dur(min)}`);

/* ---------- avisos ---------- */

export type TipoAviso = 'pronto' | 'chamado' | 'pedido';
export const avisoDe = (t: Tarefa): TipoAviso | null => (t.tipo === 'entregar' && !t.aCaminho ? 'pronto' : t.tipo === 'chamado' ? 'chamado' : t.tipo === 'aprovar' ? 'pedido' : null);
export type Vistos = Record<string, 1>;
/**
 * Quais tarefas são novas. A primeira leitura não avisa; a que já foi vista não avisa de novo; adiada que voltou avisa.
 * Em pausa, só o urgente e dele.
 */
export function novidades(antes: Vistos | null, ts: readonly Tarefa[], pausa: boolean): { novas: Tarefa[]; vistos: Vistos } {
  const vistos: Vistos = {};
  const novas: Tarefa[] = [];
  for (const t of ts) {
    if (t.adiadaAte) continue;
    vistos[t.id] = 1;
    // "a caminho" é o passo que ele mesmo acabou de dar
    if (antes && !antes[t.id] && !t.aCaminho && !(pausa && !(t.meu && t.urg >= 2))) novas.push(t);
  }
  return { novas, vistos };
}

export function resumoDaEntrada(r: Retrato, agora: number): { mesas: MesaSalao[]; pessoas: number; pedidos: number; chamados: number; prontos: number } {
  const ts = tarefas(r, agora), mesas = minhasMesas(r.salao, r.resumo.pessoaId);
  return {
    mesas, pessoas: mesas.reduce((s, m) => s + m.qtdPessoas, 0), pedidos: ts.filter(t => t.tipo === 'aprovar' && t.meu).length,
    chamados: ts.filter(t => t.tipo === 'chamado' && t.meu).length, prontos: ts.filter(t => t.tipo === 'entregar' && t.meu).reduce((s, t) => s + (t.levar?.length ?? 0), 0),
  };
}
