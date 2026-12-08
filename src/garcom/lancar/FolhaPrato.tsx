// Folha do prato: para quem, quantidade, opção obrigatória, observações, alergia em vermelho e o que costuma ir junto.
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Minus, Plus, TriangleAlert } from 'lucide-react-native';
import type { MesaDetalhe } from '../mesa/tipos';
import { Botao, Folha, Foto, Txt } from '../pecas';
import { primeiro } from '../regras';
import { COR, F, useCores } from '../tema';
import { ALERGIAS, alergiaDe, alternarAlergia, Cardapio, faltando, LinhaCarrinho, livres, marcarOpcao, MESA, moeda, observacoesProntas, Produto } from './carrinho';

export type Edicao = Omit<LinhaCarrinho, 'k'>;

export function Chip({ rotulo, on, onPress, alerta, desligado, papel = 'button' }: { rotulo: string; on: boolean; onPress: () => void; alerta?: boolean; desligado?: boolean; papel?: 'button' | 'radio' | 'checkbox' }) {
  const { c } = useCores(), cor = alerta ? COR.bad : c.ac;
  return <Pressable accessibilityRole={papel} accessibilityState={{ selected: on, checked: papel === 'button' ? undefined : on, disabled: !!desligado }} disabled={desligado} onPress={onPress}
    style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', borderWidth: 1.5, borderColor: on ? cor : c.ln, backgroundColor: on ? (alerta ? c.badBg : c.acBg) : c.sf, opacity: desligado ? .55 : 1 }}>
    <Txt t={13.5} peso="x" cor={on ? (alerta ? c.badInk : c.acInk) : c.ink}>{rotulo}</Txt>
  </Pressable>;
}

export function Passo({ qtd, onMudar, min = 1, grande, nome }: { qtd: number; onMudar: (q: number) => void; min?: number; grande?: boolean; nome: string }) {
  const { c } = useCores(), t = grande ? 52 : 40, ic = grande ? 22 : 18;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: grande ? 14 : 2 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Menos um ${nome}`} disabled={qtd <= min} hitSlop={4} onPress={() => onMudar(qtd - 1)} style={{ width: t, height: t, borderRadius: t / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.hover, opacity: qtd <= min ? .4 : 1 }}><Minus size={ic} color={c.ink} /></Pressable>
    <Txt t={grande ? 24 : 16} peso="x" style={{ minWidth: grande ? 44 : 26, textAlign: 'center' }}>{qtd}</Txt>
    <Pressable accessibilityRole="button" accessibilityLabel={`Mais um ${nome}`} hitSlop={4} onPress={() => onMudar(qtd + 1)} style={{ width: t, height: t, borderRadius: t / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ac }}><Plus size={ic} color={c.onAc} /></Pressable>
  </View>;
}

export function Campo({ valor, onMudar, rotulo, dica, foco, max = 120, onEnter }: { valor: string; onMudar: (v: string) => void; rotulo: string; dica: string; foco?: boolean; max?: number; onEnter?: () => void }) {
  const { c } = useCores();
  return <TextInput accessibilityLabel={rotulo} value={valor} onChangeText={onMudar} placeholder={dica} placeholderTextColor={c.mu} autoFocus={foco} maxLength={max} autoComplete="off" returnKeyType="done" onSubmitEditing={onEnter}
    style={{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: c.ln, backgroundColor: c.sf, paddingHorizontal: 14, fontFamily: F.n, fontSize: 16, color: c.ink }} />;
}

const Bloco = ({ titulo, erro, children }: { titulo: string; erro?: boolean; children: React.ReactNode }) => {
  const { c } = useCores();
  return <View style={{ gap: 8, ...(erro ? { padding: 10, borderRadius: 14, borderWidth: 1.5, borderColor: COR.bad, backgroundColor: c.badBg } : {}) }}><Txt t={12.5} mu={!erro} cor={erro ? c.badInk : undefined}>{titulo}</Txt>{children}</View>;
};
const Fileira = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

export function FolhaPrato({ produto, cardapio, mesa, inicial, editando, onFechar, onOk, onSugerir }: {
  produto: Produto; cardapio: Cardapio; mesa: MesaDetalhe | null; inicial: Edicao; editando: boolean; onFechar: () => void; onOk: (e: Edicao) => void; onSugerir: (p: Produto, alvo: string) => void;
}) {
  const { c } = useCores(), [e, setE] = useState<Edicao>(inicial), [outra, setOutra] = useState(!!inicial.outra), [erro, setErro] = useState<string | null>(null), [sugeriu, setSugeriu] = useState(false);
  const mudar = (x: Partial<Edicao>) => setE(a => ({ ...a, ...x }));
  const pessoas = mesa?.pessoas ?? [], nome = e.alvo === MESA ? '' : primeiro(pessoas.find(p => p.id === e.alvo)?.nome) || 'Cliente', daFicha = alergiaDe(mesa, e.alvo), alergia = e.alergia || daFicha;
  const alergias = [...new Set([...ALERGIAS, ...daFicha.split(', ').filter(Boolean), ...e.alergia.split(', ').filter(Boolean)])];
  const junto = !editando && produto.combina ? cardapio.produtos.find(p => p.id === produto.combina && !p.acabou) : undefined;
  const ok = () => {
    const f = faltando(produto, e.opcoes);
    if (f) { setErro(f.id); return; }
    onOk({ ...e, outra: e.outra.trim() });
  };
  return <Folha aberta titulo={produto.nome} texto={[moeda(produto.preco), produto.descricao].filter(Boolean).join(' · ')} onFechar={onFechar}
    rodape={<Botao alto={54} rotulo={`${editando ? 'Salvar' : 'Adicionar'} · ${moeda(produto.preco * e.qtd)}`} onPress={ok} />}>
    {!!alergia && <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 11, borderRadius: 14, backgroundColor: COR.bad }}>
      <TriangleAlert size={18} color="#fff" /><Txt t={13.5} cor="#fff" style={{ flex: 1 }}><Txt t={13.5} peso="x" cor="#fff">{e.alvo === MESA ? 'Alergia' : `${nome} tem alergia`}:</Txt> {alergia}. A cozinha vai ver.</Txt>
    </View>}
    {pessoas.length > 0 && <Bloco titulo="Para quem"><Fileira>
      {[{ id: MESA, n: 'Mesa toda' }, ...pessoas.map(p => ({ id: p.id, n: primeiro(p.nome) || 'Cliente' }))].map(p => <Chip key={p.id} papel="radio" rotulo={p.n} on={e.alvo === p.id} onPress={() => mudar({ alvo: p.id, alergia: alergiaDe(mesa, p.id) })} />)}
    </Fileira></Bloco>}
    <Bloco titulo="Quantidade"><Passo grande qtd={e.qtd} nome={produto.nome} onMudar={qtd => mudar({ qtd })} /></Bloco>
    {produto.grupos.map(g => {
      const l = livres(g), pagas = g.opcoes.filter(o => o.preco > 0), precisa = g.min > 0 && l.length > 0;
      return <Bloco key={g.id} titulo={`${g.nome} ${precisa ? (g.max <= 1 ? '(escolha um)' : `(escolha ${g.min === g.max ? g.min : `de ${g.min} a ${g.max}`})`) : '(se quiser)'}`} erro={erro === g.id}>
        <Fileira>{l.map(o => <Chip key={o.nome} papel={g.max <= 1 ? 'radio' : 'checkbox'} rotulo={o.nome} on={(e.opcoes[g.id] ?? []).includes(o.nome)} onPress={() => { setErro(null); mudar({ opcoes: marcarOpcao(g, e.opcoes, o.nome) }); }} />)}
          {pagas.map(o => <Chip key={o.nome} rotulo={`${o.nome} + ${moeda(o.preco)}`} on={false} desligado onPress={() => {}} />)}</Fileira>
        {pagas.length > 0 && <Txt t={12} mu>Adicional pago ainda não entra na conta da mesa. Lance como item à parte.</Txt>}
      </Bloco>;
    })}
    <Bloco titulo="Observação"><Fileira>
      {observacoesProntas(cardapio.categorias.find(x => x.id === produto.categoriaId)).map(o => <Chip key={o} papel="checkbox" rotulo={o} on={e.obs.includes(o)} onPress={() => mudar({ obs: e.obs.includes(o) ? e.obs.filter(x => x !== o) : [...e.obs, o] })} />)}
      <Chip rotulo="Outra…" on={outra} onPress={() => { if (outra) mudar({ outra: '' }); setOutra(!outra); }} />
    </Fileira>{outra && <Campo rotulo="Outra observação" dica="Escreva a observação" foco={!inicial.outra} valor={e.outra} onMudar={v => mudar({ outra: v })} />}</Bloco>
    <Bloco titulo="Alergia?"><Fileira>{alergias.map(a => <Chip key={a} alerta papel="checkbox" rotulo={a} on={e.alergia.split(', ').includes(a)} onPress={() => mudar({ alergia: alternarAlergia(e.alergia, a) })} />)}</Fileira></Bloco>
    {junto && !sugeriu && <Pressable accessibilityRole="button" onPress={() => { setSugeriu(true); onSugerir(junto, e.alvo); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: c.infoBg, opacity: pressed ? .7 : 1 })}>
      <Foto uri={junto.foto} nome={junto.nome} tam={34} /><Txt t={13} style={{ flex: 1 }}>Quem pede <Txt t={13} peso="x">{produto.nome.toLowerCase()}</Txt> costuma pedir {junto.nome.toLowerCase()}</Txt><Txt t={13.5} peso="x" cor={c.infoInk}>+ {junto.nome.split(' ')[0]}</Txt>
    </Pressable>}
  </Folha>;
}
