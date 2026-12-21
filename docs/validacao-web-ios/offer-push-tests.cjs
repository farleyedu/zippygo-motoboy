const { test } = require('node:test'), assert = require('node:assert/strict');
const { swFixture: fixture, assertNeutral } = require('./sw-fixture.cjs');
const offer = () => ({ offerId: 'oferta-qa', recipientSessionId: 'turno-qa', expiresAtUtc: new Date(Date.now() + 60000).toISOString(), sound: true, vibration: true });
const secrets = ['oferta-qa', 'turno-qa', 'pedido', 'rota'];
test('Push web de oferta usa aviso persistente e identidade sem aceitar pedidos', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.push(offer());
  assert.equal(f.shown.length, 1); assert.equal(f.shown[0].tag, 'offer:oferta-qa'); assert.equal(f.shown[0].requireInteraction, true);
  assert.equal(f.shown[0].data.recipientSessionId, 'turno-qa'); assert.equal(f.opened.length, 0);
  assert.equal(f.shown[0].renotify, false, 'Reenvio com a mesma tag atualiza o aviso sem repetir o alerta.');
});
// Parte A: todo push mostra uma notificação; quando o conteúdo não pode aparecer, só o aviso neutro.
test('Oferta vencida mostra só o aviso neutro, nunca como pedido valendo', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.push({ ...offer(), expiresAtUtc: new Date(Date.now() - 1).toISOString() });
  assert.equal(f.shown.length, 1); assertNeutral(assert, f.shown[0], secrets);
});
test('Oferta de outra sessão mostra só o aviso neutro, sem dados da oferta', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.push({ ...offer(), recipientSessionId: 'turno-alheio' });
  assert.equal(f.shown.length, 1); assertNeutral(assert, f.shown[0], [...secrets, 'turno-alheio']);
});
test('Oferta recebida depois de sair do turno mostra só o aviso neutro', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.context(null); await f.push(offer());
  assert.equal(f.shown.length, 1); assertNeutral(assert, f.shown[0], secrets);
});
test('Oferta incompleta ou com prazo ilegível mostra só o aviso neutro', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.push({ offerId: 'oferta-qa', expiresAtUtc: new Date(Date.now() + 60000).toISOString() });
  await f.push({ ...offer(), expiresAtUtc: 'amanhã' });
  await f.push(null);
  assert.equal(f.shown.length, 3); f.shown.forEach(n => assertNeutral(assert, n, secrets));
});
test('Dados ilegíveis (JSON quebrado) mostram só o aviso neutro', async () => {
  const f = fixture(); await f.context('turno-qa');
  await f.pushRaw(() => { throw new SyntaxError('JSON inválido'); });
  assert.equal(f.shown.length, 1); assertNeutral(assert, f.shown[0], secrets);
});
test('Avisos neutros usam a mesma tag: no máximo um na tela', async () => {
  const f = fixture(); await f.context('outro');
  await f.push(offer()); await f.push({ ...offer(), offerId: 'oferta-2' });
  assert.equal(new Set(f.shown.map(n => n.tag)).size, 1); assert.equal(f.shown[1].renotify, false);
});
test('Toque no aviso neutro só abre o app, sem abrir oferta', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.click({ modo: 'neutro' });
  assert.deepEqual(f.opened, ['/']); assert.equal(f.messages.length, 0);
  const g = fixture('open'); await g.click({ modo: 'neutro' });
  assert.equal(g.focused.length, 1); assert.equal(g.messages.length, 0);
});
test('Toque no aviso reabre sobre o mapa e preserva a página atual', async () => {
  const f = fixture('open'); await f.context('turno-qa'); await f.click(offer());
  assert.equal(f.focused.length, 1); assert.equal(f.opened.length, 0);
  assert.equal(f.messages[0].type, 'offer-notification'); assert.equal(f.messages[0].offerId, 'oferta-qa');
});
test('Abertura a frio usa início com retomada automática; aviso vencido não abre nada', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.click(offer());
  assert.equal(f.opened[0], '/?offerNotice=oferta-qa');
  await f.click({ ...offer(), expiresAtUtc: new Date(Date.now() - 1).toISOString() }); assert.equal(f.opened.length, 1);
});
test('Toque em oferta de outra sessão não abre nada', async () => {
  const f = fixture(); await f.context('turno-qa'); await f.click({ ...offer(), recipientSessionId: 'turno-alheio' });
  assert.equal(f.opened.length, 0); assert.equal(f.messages.length, 0);
});
