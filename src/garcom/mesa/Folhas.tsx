// Folhas da mesa: motivo, menu do item (com cadeado), de quem é, dividir, outra mesa, mudar, parte entregue, anotar e alergia.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ArrowLeftRight, Check, ChevronRight, Gift, HandPlatter, Lock, LucideIcon, Pencil, Play, RotateCcw, Split, Trash2, UtensilsCrossed, Users } from 'lucide-react-native';
import { vibrar } from '../avisos';
import { useGarcom } from '../GarcomContext';
import { ALERGIAS, alternarAlergia, moeda } from '../lancar/carrinho';
import { Campo, Chip, Passo } from '../lancar/FolhaPrato';
import { Avatar, Botao, Cartao, Folha, Foto, Linha, Txt, Vazio } from '../pecas';
import { aberta, primeiro } from '../regras';
import { COR, useCores } from '../tema';
import { donoDe, OpcaoMenu, rotuloEstado } from './regras';
import type { ItemMesa, MesaDetalhe, Pessoa } from './tipos';

export const Cadeado = ({ tam = 15 }: { tam?: number }) => { const { c } = useCores(); return <View accessible accessibilityLabel="O gerente aprova" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Lock size={tam} color={c.warnInk} /></View>; };

export type PedidoDeMotivo = { titulo: string; texto?: string; sugestoes: string[]; gerente: boolean; res: (motivo: string | null) => void };
/** Motivo em botões ou escrito. Com cadeado, diz que o gerente aprova e que o garçom segue. */
export function FolhaMotivoMesa({ p, onFechar }: { p: PedidoDeMotivo; onFechar: () => void }) {
  const { c } = useCores(), [m, setM] = useState(''), [outro, setOutro] = useState(false);
  const fim = (v: string | null) => { p.res(v); onFechar(); };
  return <Folha aberta titulo={p.titulo} texto={p.texto ?? 'Fica anotado com o seu nome.'} onFechar={() => fim(null)} fechar="Voltar" rodape={<Botao alto={52} icone={p.gerente ? Lock : undefined} rotulo={p.gerente ? 'Pedir ao gerente' : 'Continuar'} desligado={!m.trim()} onPress={() => fim(m.trim())} />}>
    {p.gerente && <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 11, borderRadius: 14, backgroundColor: c.warnBg }}><Lock size={16} color={c.warnInk} /><Txt t={13} style={{ flex: 1 }}>O gerente aprova. Você segue atendendo e é avisado da resposta.</Txt></View>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{p.sugestoes.map(s => <Chip key={s} papel="radio" rotulo={s} on={!outro && m === s} onPress={() => { setOutro(false); setM(s); }} />)}<Chip rotulo="Outro motivo…" on={outro} onPress={() => { setOutro(true); setM(''); }} /></View>
    {outro && <Campo rotulo="Motivo" dica="Escreva o motivo" foco valor={m} onMudar={setM} />}
  </Folha>;
}

const ICONE: Record<OpcaoMenu['k'], [LucideIcon, string]> = {
  de: [ArrowLeftRight, '#0ea5b7'], dividir: [Split, '#0ea5b7'], outra: [UtensilsCrossed, '#0ea5b7'], pegar: [HandPlatter, COR.ok], retirado: [Check, COR.ok], soltar: [Play, COR.ok], voltou: [RotateCcw, COR.bad], editar: [Pencil, '#8b5cf6'], cortesia: [Gift, '#8b5cf6'], cancelar: [Trash2, COR.bad],
};
export function MenuDoItem({ i, mesa, opcoes, onFechar, onEscolher }: { i: ItemMesa; mesa: MesaDetalhe; opcoes: OpcaoMenu[]; onFechar: () => void; onEscolher: (o: OpcaoMenu) => void }) {
  return <Folha aberta titulo={`${i.qtd}× ${i.nome}`} texto={[donoDe(i, mesa), rotuloEstado(i), moeda(i.preco * i.qtd)].join(' · ')} onFechar={onFechar}>
    <Cartao style={{ padding: 0 }}>{opcoes.map((o, k) => { const [I, cor] = ICONE[o.k]; return <Linha key={o.k} icone={I} cor={cor} titulo={o.rotulo} texto={o.modo === 'gerente' ? 'o gerente aprova' : o.modo === 'motivo' ? 'pede o motivo' : null} ultima={k === opcoes.length - 1} direita={o.modo === 'gerente' ? <Cadeado tam={17} /> : undefined} onPress={() => { vibrar(); onEscolher(o); }} />; })}</Cartao>
  </Folha>;
}

const Opcao = ({ on, onPress, children, papel = 'button' }: { on?: boolean; onPress: () => void; children: React.ReactNode; papel?: 'button' | 'checkbox' }) => {
  const { c } = useCores();
  return <Pressable accessibilityRole={papel} accessibilityState={papel === 'checkbox' ? { checked: !!on } : undefined} onPress={() => { vibrar(); onPress(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, padding: 10, borderRadius: 16, backgroundColor: c.sf, borderWidth: 1.5, borderColor: on ? COR.ok : c.ln, opacity: pressed ? .7 : 1 })}>{children}</Pressable>;
};
const Marca = ({ on }: { on: boolean }) => { const { c } = useCores(); return <View style={{ width: 26, height: 26, borderRadius: 9, borderWidth: 2, borderColor: on ? COR.ok : c.mesaBorda, backgroundColor: on ? COR.ok : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on && <Check size={16} color="#fff" />}</View>; };
const nomeDe = (p: Pessoa | undefined, padrao: string) => primeiro(p?.nome) || padrao;

export function FolhaDeQuem({ i, mesa, onFechar, onEscolher }: { i: ItemMesa; mesa: MesaDetalhe; onFechar: () => void; onEscolher: (comandaId: string, nome: string) => void }) {
  return <Folha aberta titulo="É de…" texto={`${i.qtd}× ${i.nome}`} onFechar={onFechar} fechar="Voltar">
    {mesa.comandas.filter(c => c.aberta).map(c => { const p = mesa.pessoas.find(x => x.id === c.pessoaId), n = c.tipo === 'coletiva' ? 'Mesa toda' : nomeDe(p, c.nome); return <Opcao key={c.id} onPress={() => onEscolher(c.id, c.tipo === 'coletiva' ? 'mesa toda' : n)}><Avatar nome={n} tam={38} /><View style={{ flex: 1 }}><Txt t={15} peso="x">{n}</Txt>{c.tipo === 'coletiva' && <Txt t={12} mu>conta da mesa</Txt>}</View>{i.comandaIds.length === 1 && i.comandaIds[0] === c.id && <Txt t={12} mu>agora</Txt>}</Opcao>; })}
  </Folha>;
}

export function FolhaDividir({ i, mesa, onFechar, onOk }: { i: ItemMesa; mesa: MesaDetalhe; onFechar: () => void; onOk: (ids: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([]), contas = mesa.comandas.filter(c => c.aberta && c.tipo === 'individual');
  return <Folha aberta titulo="Dividir entre…" texto={`${i.qtd}× ${i.nome} · divide igual`} onFechar={onFechar} fechar="Voltar" rodape={<Botao alto={52} icone={Split} desligado={sel.length < 2} rotulo={sel.length > 1 ? `Dividir entre ${sel.length} · ${moeda(i.preco * i.qtd / sel.length)} cada` : 'Marque duas ou mais pessoas'} onPress={() => onOk(sel)} />}>
    {contas.map(c => { const on = sel.includes(c.id), n = nomeDe(mesa.pessoas.find(p => p.id === c.pessoaId), c.nome); return <Opcao key={c.id} papel="checkbox" on={on} onPress={() => setSel(on ? sel.filter(x => x !== c.id) : [...sel, c.id])}><Marca on={on} /><Avatar nome={n} tam={34} /><Txt t={15} peso="x" style={{ flex: 1 }}>{n}</Txt></Opcao>; })}
  </Folha>;
}

export function FolhaOutraMesa({ titulo, texto, exceto, onFechar, onEscolher }: { titulo: string; texto: string; exceto: string[]; onFechar: () => void; onEscolher: (mesaId: string, numero: string, versao: number) => void }) {
  const g = useGarcom(), { c } = useCores(), eu = g.retrato?.resumo.pessoaId, l = (g.retrato?.salao ?? []).filter(m => aberta(m) && !m.juntaCom && !exceto.includes(m.mesaId)).sort((a, b) => Number(b.garcomId === eu) - Number(a.garcomId === eu));
  return <Folha aberta titulo={titulo} texto={texto} onFechar={onFechar} fechar="Voltar">
    {!l.length && <Vazio titulo="Não há outra mesa aberta" texto="Quando abrir outra, ela aparece aqui." tam={52} />}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{l.map(m => <Pressable key={m.mesaId} accessibilityRole="button" accessibilityLabel={`Mesa ${m.numero}`} onPress={() => { vibrar(); onEscolher(m.mesaId, m.numero, m.versao); }} style={({ pressed }) => ({ width: '30.8%', minHeight: 78, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.sf, borderWidth: 2, borderColor: m.garcomId === eu ? c.ac : c.ln, opacity: pressed ? .7 : 1 })}><Txt t={24} peso="x">{m.numero}</Txt><Txt t={12} mu>{m.garcomId === eu ? 'sua' : primeiro(m.garcomNome) || 'livre'}</Txt></Pressable>)}</View>
  </Folha>;
}

export function FolhaMudar({ i, gerente, onFechar, onOk }: { i: ItemMesa; gerente: boolean; onFechar: () => void; onOk: (qtd: number, obs: string) => void }) {
  const [qtd, setQtd] = useState(i.qtd), [obs, setObs] = useState(i.obs ?? ''), igual = qtd === i.qtd && obs.trim() === (i.obs ?? '');
  return <Folha aberta titulo={`Mudar ${i.nome}`} texto={gerente ? 'A cozinha já começou: o gerente aprova.' : 'Ainda dá, a cozinha não começou.'} onFechar={onFechar} fechar="Voltar" rodape={<Botao alto={52} icone={gerente ? Lock : undefined} desligado={igual} rotulo={gerente ? 'Pedir ao gerente' : 'Salvar'} onPress={() => onOk(qtd, obs.trim())} />}>
    <Passo grande qtd={qtd} nome={i.nome} onMudar={setQtd} /><Campo rotulo="Observação" dica="Observação" valor={obs} max={200} onMudar={setObs} />
  </Folha>;
}

export function FolhaParte({ itens, mesa, onFechar, onOk }: { itens: ItemMesa[]; mesa: MesaDetalhe; onFechar: () => void; onOk: (levou: ItemMesa[], faltou: ItemMesa[]) => void }) {
  const [fora, setFora] = useState<string[]>([]), levou = itens.filter(i => !fora.includes(i.id));
  return <Folha aberta titulo="Levou só uma parte?" texto="Desmarque o que ficou para trás: continua pronto." onFechar={onFechar} fechar="Voltar" rodape={<Botao alto={52} cor={COR.ok} icone={HandPlatter} desligado={!levou.length} rotulo={levou.length ? `Levei ${levou.length} de ${itens.length}` : 'Marque o que levou'} onPress={() => onOk(levou, itens.filter(i => fora.includes(i.id)))} />}>
    {itens.map(i => { const on = !fora.includes(i.id); return <Opcao key={i.id} papel="checkbox" on={on} onPress={() => setFora(on ? [...fora, i.id] : fora.filter(x => x !== i.id))}><Marca on={on} /><Foto uri={i.foto} nome={i.nome} tam={40} /><View style={{ flex: 1 }}><Txt t={14.5} peso="x">{i.qtd}× {i.nome}</Txt><Txt t={12} mu>{donoDe(i, mesa)}</Txt></View></Opcao>; })}
  </Folha>;
}

export function FolhaQualItem({ titulo, itens, mesa, onFechar, onEscolher }: { titulo: string; itens: ItemMesa[]; mesa: MesaDetalhe; onFechar: () => void; onEscolher: (i: ItemMesa) => void }) {
  const { c } = useCores();
  return <Folha aberta titulo={titulo} onFechar={onFechar} fechar="Voltar">
    {itens.map(i => <Opcao key={i.id} onPress={() => onEscolher(i)}><Foto uri={i.foto} nome={i.nome} tam={40} /><View style={{ flex: 1 }}><Txt t={14.5} peso="x">{i.qtd}× {i.nome}</Txt><Txt t={12} mu>{donoDe(i, mesa)} · {rotuloEstado(i).toLowerCase()}</Txt></View><ChevronRight size={18} color={c.mu} /></Opcao>)}
  </Folha>;
}

const NOTAS: [string, string, string][] = [['demora', 'Reclamou da demora', '#f5b301'], ['comida', 'Reclamou da comida', '#e5304f'], ['atendimento', 'Reclamou do atendimento', '#e5304f'], ['elogio', 'Elogiou', '#12b76a']];
export function FolhaAnotar({ onFechar, onOk }: { onFechar: () => void; onOk: (tipo: string, rotulo: string) => void }) {
  return <Folha aberta titulo="O que o cliente disse?" texto="Vai para “Como foi o dia”, com o seu nome." onFechar={onFechar} fechar="Voltar"><Cartao style={{ padding: 0 }}>{NOTAS.map(([k, r, cor], n) => <Linha key={k} icone={Pencil} cor={cor} titulo={r} ultima={n === NOTAS.length - 1} onPress={() => { vibrar(); onOk(k, r); }} />)}</Cartao></Folha>;
}

export function FolhaAlergia({ p, onFechar, onOk }: { p: Pessoa; onFechar: () => void; onOk: (texto: string) => void }) {
  const [a, setA] = useState(p.alergia ?? ''), lista = [...new Set([...ALERGIAS, ...a.split(', ').filter(Boolean)])], [outra, setOutra] = useState('');
  return <Folha aberta titulo={`Alergia de ${primeiro(p.nome) || 'cliente'}`} texto="Aparece em vermelho em todo pedido desta pessoa." onFechar={onFechar} fechar="Voltar" rodape={<Botao alto={52} rotulo="Salvar" onPress={() => onOk([a, outra.trim()].filter(Boolean).join(', '))} />}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{lista.map(x => <Chip key={x} alerta papel="checkbox" rotulo={x} on={a.split(', ').includes(x)} onPress={() => setA(alternarAlergia(a, x))} />)}</View>
    <Campo rotulo="Outra alergia" dica="Outra alergia" valor={outra} max={80} onMudar={setOutra} />
  </Folha>;
}

export function FolhaPessoa({ numero, onFechar, onOk }: { numero: string; onFechar: () => void; onOk: (nome: string) => void }) {
  const [n, setN] = useState('');
  return <Folha aberta titulo="Incluir uma pessoa" texto={`Mesa ${numero}. Com nome, o pedido sai separado.`} onFechar={onFechar} fechar="Voltar" rodape={<Botao alto={52} icone={Users} rotulo="Pôr na mesa" onPress={() => onOk(n.trim())} />}><Campo rotulo="Nome da pessoa" dica="Nome (opcional)" foco max={80} valor={n} onMudar={setN} onEnter={() => onOk(n.trim())} /></Folha>;
}
