// Service worker de avisos (public/offer-push-sw.js) rodando em sandbox Node, sem navegador.
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const script = fs.readFileSync(path.join(__dirname, '../../public/offer-push-sw.js'), 'utf8');
// Objetos do sandbox têm outro protótipo; a cópia permite comparar com deepEqual.
const plain = value => JSON.parse(JSON.stringify(value));
/** windows: [] (app fechado), 'open' (janela aberta sem foco) ou 'focused' (app em foco). */
function swFixture(windows = []) {
  const listeners = {}, stored = new Map(), shown = [], focused = [], messages = [], opened = [];
  const list = windows === 'open' ? [{ focused: false }] : windows === 'focused' ? [{ focused: true }] : windows;
  const clients = list.map(w => ({ url: 'https://qa.exemplo.invalid/mapa', focused: !!w.focused, focus: async () => focused.push(true), postMessage: data => messages.push(plain(data)) }));
  const self = { location: { origin: 'https://qa.exemplo.invalid' },
    addEventListener: (type, handler) => { listeners[type] = handler; },
    registration: { showNotification: async (title, options) => shown.push(plain({ title, ...options })) },
    clients: { matchAll: async () => clients, openWindow: async url => opened.push(url) },
  };
  vm.runInNewContext(script, { self, URL, Response, Date, JSON, caches: { open: async () => ({ put: async (key, value) => stored.set(key, value), match: async key => stored.get(key)?.clone() }) } });
  const fire = async (type, data) => { let work; listeners[type]({ data, notification: { data, close() {} }, waitUntil: value => { work = value; } }); await work; };
  return {
    shown, messages, opened, focused,
    context: sessionId => fire('message', { type: 'operational-session', sessionId }),
    garcom: pessoaId => fire('message', { type: 'garcom-session', pessoaId }),
    push: data => fire('push', { json: () => data }),
    pushRaw: json => fire('push', { json }),
    click: data => fire('notificationclick', data),
  };
}
/** Todo texto visível e dados de uma notificação, para provar que nada da oferta/conversa vazou. */
function visible(notice) { return JSON.stringify({ title: notice.title, body: notice.body, data: notice.data, tag: notice.tag }); }
const NEUTRAL = 'zippygo:neutro';
function assertNeutral(assert, notice, secrets) {
  assert.equal(notice.tag, NEUTRAL); assert.equal(notice.title, 'ZippyGo'); assert.equal(notice.silent, true);
  assert.equal(notice.requireInteraction, undefined); assert.equal(notice.vibrate, undefined);
  assert.deepEqual(notice.data, { modo: 'neutro' });
  for (const secret of secrets) assert.ok(!visible(notice).includes(secret), 'Aviso neutro vazou: ' + secret);
}
module.exports = { swFixture, visible, assertNeutral, NEUTRAL };
