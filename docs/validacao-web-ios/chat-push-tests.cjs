// Avisos de chat e do garçom no service worker (Parte A e B do push web com o app fechado).
const { test } = require('node:test'), assert = require('node:assert/strict');
const { swFixture: fixture, assertNeutral, visible } = require('./sw-fixture.cjs');
const chat = (extra = {}) => ({ modo: 'chat', chatMessageId: 'msg-qa', channel: 'store', threadKey: 'store:5', recipientSessionId: 'turno-qa',
  estabelecimentoId: 'loja-qa', mentioned: false, sound: true, vibration: true, ...extra });
const secrets = ['msg-qa', 'store:5', 'turno-qa', 'loja-qa'];

test('Chat com app fechado: aviso agrupado por conversa, sem texto da mensagem', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.push(chat());
  assert.equal(f.shown.length, 1);
  const n = f.shown[0];
  assert.equal(n.tag, 'chat:store:5'); assert.equal(n.title, 'Nova mensagem da equipe'); assert.equal(n.body, 'Toque para abrir a conversa.');
  assert.equal(n.silent, false); assert.deepEqual(n.vibrate, [80]); assert.equal(n.renotify, false);
  assert.deepEqual(n.data, { modo: 'chat', chatMessageId: 'msg-qa', channel: 'store', threadKey: 'store:5', recipientSessionId: 'turno-qa' });
});
test('Menção repete o alerta na mesma conversa; mensagens comuns só substituem', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.push(chat({ mentioned: true })); await f.push(chat({ chatMessageId: 'msg-2' }));
  assert.equal(f.shown[0].title, 'Você foi mencionado'); assert.equal(f.shown[0].renotify, true);
  assert.equal(f.shown[1].tag, f.shown[0].tag); assert.equal(f.shown[1].renotify, false);
});
test('Preferências de som e vibração (e o silenciar aplicado pelo servidor) são respeitadas', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.push(chat({ sound: false, vibration: false }));
  assert.equal(f.shown[0].silent, true); assert.equal(f.shown[0].vibrate, undefined);
  await f.push(chat({ sound: undefined, vibration: undefined }));
  assert.equal(f.shown[1].silent, true, 'Sem preferência explícita não toca.');
});
test('Chat de outra sessão ou depois de sair mostra só o aviso neutro', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.push(chat({ recipientSessionId: 'turno-alheio' }));
  await f.context(null); await f.push(chat());
  assert.equal(f.shown.length, 2); f.shown.forEach(n => assertNeutral(assert, n, [...secrets, 'turno-alheio']));
});
test('Chat com dados incompletos mostra só o aviso neutro', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.push(chat({ threadKey: '' })); await f.push({ modo: 'chat' });
  assert.equal(f.shown.length, 2); f.shown.forEach(n => assertNeutral(assert, n, secrets));
});
test('Com o app em foco: aviso sem som nem vibração e o app é chamado para fechá-lo', async () => {
  const f = fixture('focused'); await f.context('turno-qa'); await f.push(chat({ mentioned: true }));
  assert.equal(f.shown.length, 1, 'O navegador exige uma notificação mesmo em foco.');
  assert.equal(f.shown[0].silent, true); assert.equal(f.shown[0].vibrate, undefined); assert.equal(f.shown[0].renotify, false);
  assert.deepEqual(f.messages, [{ type: 'push-shown-in-focus', tag: 'chat:store:5' }]);
});
test('Toque no chat com app aberto foca e pede ao app abrir a conversa', async () => {
  const f = fixture('open'); await f.context('turno-qa'); await f.click(chat());
  assert.equal(f.focused.length, 1); assert.equal(f.opened.length, 0);
  assert.deepEqual(f.messages[0], { type: 'chat-notification', chatMessageId: 'msg-qa', channel: 'store', threadKey: 'store:5', recipientSessionId: 'turno-qa' });
});
test('Toque no chat com app fechado abre o início; a conversa só abre depois da sessão confirmada', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.click(chat());
  assert.equal(f.opened.length, 1); assert.ok(f.opened[0].startsWith('/?chatNotice='));
  assert.deepEqual(JSON.parse(decodeURIComponent(f.opened[0].slice('/?chatNotice='.length))).recipientSessionId, 'turno-qa');
});
test('Toque em chat de outra sessão não abre nada', async () => {
  const f = fixture(); await f.context('outro-turno'); await f.click(chat());
  assert.equal(f.opened.length, 0); assert.equal(f.messages.length, 0);
});

const garcom = (extra = {}) => ({ modo: 'garcom', title: 'Mesa 4 chamou', body: 'Pedido da mesa 4', vibrate: [200], data: { tipo: 'chamado', id: 'c1', pessoaId: 'ana' }, ...extra });
test('Garçom: aviso de outra pessoa mostra só o aviso neutro', async () => {
  const f = fixture(); await f.garcom('bruno'); await f.push(garcom());
  assert.equal(f.shown.length, 1); assertNeutral(assert, f.shown[0], ['Mesa 4', 'mesa 4', 'ana', 'c1']);
  const g = fixture(); await g.garcom(null); await g.push(garcom());
  assertNeutral(assert, g.shown[0], ['Mesa 4', 'ana']);
});
test('Garçom: com o app em foco mostra sem som/vibração e pede ao app fechar', async () => {
  const f = fixture('focused'); await f.garcom('ana'); await f.push(garcom());
  assert.equal(f.shown.length, 1); assert.equal(f.shown[0].silent, true); assert.equal(f.shown[0].vibrate, undefined);
  assert.deepEqual(f.messages, [{ type: 'push-shown-in-focus', tag: 'garcom:chamado:c1' }]);
});
test('Garçom: app em segundo plano continua com alerta e vibração', async () => {
  const f = fixture('open'); await f.garcom('ana'); await f.push(garcom());
  assert.equal(f.shown[0].renotify, true); assert.deepEqual(f.shown[0].vibrate, [200]); assert.equal(f.shown[0].silent, undefined);
  assert.ok(visible(f.shown[0]).includes('Mesa 4'));
});
