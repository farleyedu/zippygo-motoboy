// Service worker de avisos (dist/offer-push-sw.js) nos motores reais do Chromium e do WebKit.
// 1) Instala e ativa o service worker real numa origem local segura (127.0.0.1).
// 2) Roda a lógica de push/toque no motor JavaScript do navegador (V8 ou JavaScriptCore), com push simulado.
// NÃO prova entrega real: não há servidor de push, iPhone, Android, app fechado nem rede de produção.
// Uso: node docs/validacao-web-ios/push-sw-browser-tests.cjs  (QA_BROWSER=webkit para WebKit; Playwright no NODE_PATH)
const { chromium, webkit } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const dist = path.resolve(process.env.QA_DIST || path.join(__dirname, '../../dist')), engine = process.env.QA_BROWSER || 'chromium';
const source = fs.readFileSync(path.join(dist, 'offer-push-sw.js'), 'utf8');

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/offer-push-sw.js')) { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(source); }
  res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>qa</title>');
});

// Executado dentro da página. Mesmos cenários dos testes Node, agora no motor do navegador.
async function scenarios(swSource) {
  const results = [];
  const fixture = (windows) => {
    const listeners = {}, stored = new Map(), shown = [], messages = [], opened = [];
    const clients = windows.map(focused => ({ url: location.origin + '/mapa', focused, focus: async () => {}, postMessage: m => messages.push(JSON.parse(JSON.stringify(m))) }));
    const self = { location: { origin: location.origin }, addEventListener: (t, h) => { listeners[t] = h; },
      registration: { showNotification: async (title, options) => shown.push(JSON.parse(JSON.stringify({ title, ...options }))) },
      clients: { matchAll: async () => clients, openWindow: async url => opened.push(url) } };
    const caches = { open: async () => ({ put: async (k, v) => stored.set(k, v), match: async k => stored.get(k)?.clone() }) };
    new Function('self', 'caches', swSource)(self, caches);
    const fire = async (type, data) => { let work; listeners[type]({ data, notification: { data, close() {} }, waitUntil: v => { work = v; } }); await work; };
    return { shown, messages, opened, context: s => fire('message', { type: 'operational-session', sessionId: s }), garcom: p => fire('message', { type: 'garcom-session', pessoaId: p }),
      push: d => fire('push', { json: () => d }), raw: j => fire('push', { json: j }), click: d => fire('notificationclick', d) };
  };
  const leaks = (n, secrets) => secrets.filter(s => JSON.stringify(n).includes(s));
  const neutral = n => n.tag === 'zippygo:neutro' && n.title === 'ZippyGo' && n.silent === true && JSON.stringify(n.data) === '{"modo":"neutro"}';
  const offer = (x = {}) => ({ offerId: 'oferta-qa', recipientSessionId: 'turno-qa', expiresAtUtc: new Date(Date.now() + 60000).toISOString(), sound: true, vibration: true, ...x });
  const chat = (x = {}) => ({ modo: 'chat', chatMessageId: 'msg-qa', channel: 'store', threadKey: 'store:5', recipientSessionId: 'turno-qa', mentioned: false, sound: true, vibration: true, ...x });
  const check = async (name, run) => { try { const detail = await run(); results.push({ name, ok: detail === true, detail: detail === true ? undefined : detail }); } catch (e) { results.push({ name, ok: false, detail: String(e) }); } };
  await check('oferta valendo mostra o pedido', async () => { const f = fixture([]); await f.context('turno-qa'); await f.push(offer()); return f.shown.length === 1 && f.shown[0].tag === 'offer:oferta-qa' || f.shown; });
  for (const [name, data] of [['oferta vencida', offer({ expiresAtUtc: new Date(Date.now() - 1).toISOString() })], ['oferta de outra sessão', offer({ recipientSessionId: 'turno-alheio' })], ['oferta sem prazo legível', offer({ expiresAtUtc: 'x' })], ['chat de outra sessão', chat({ recipientSessionId: 'turno-alheio' })], ['chat incompleto', { modo: 'chat' }]])
    await check(name + ' mostra só o aviso neutro sem dados', async () => { const f = fixture([]); await f.context('turno-qa'); await f.push(data);
      return f.shown.length === 1 && neutral(f.shown[0]) && leaks(f.shown[0], ['oferta-qa', 'turno', 'msg-qa', 'store:5']).length === 0 || f.shown; });
  await check('JSON ilegível mostra só o aviso neutro', async () => { const f = fixture([]); await f.raw(() => { throw new SyntaxError('x'); }); return f.shown.length === 1 && neutral(f.shown[0]) || f.shown; });
  await check('oferta depois de sair mostra só o aviso neutro', async () => { const f = fixture([]); await f.context('turno-qa'); await f.context(null); await f.push(offer()); return f.shown.length === 1 && neutral(f.shown[0]) || f.shown; });
  await check('garçom de outra pessoa mostra só o aviso neutro', async () => { const f = fixture([]); await f.garcom('bruno'); await f.push({ modo: 'garcom', title: 'Mesa 4', body: 'Mesa 4', data: { tipo: 't', id: 'c1', pessoaId: 'ana' } });
    return f.shown.length === 1 && neutral(f.shown[0]) && leaks(f.shown[0], ['Mesa 4', 'ana']).length === 0 || f.shown; });
  await check('chat fechado mostra aviso da conversa sem texto', async () => { const f = fixture([]); await f.context('turno-qa'); await f.push(chat());
    return f.shown.length === 1 && f.shown[0].tag === 'chat:store:5' && f.shown[0].body === 'Toque para abrir a conversa.' || f.shown; });
  await check('chat em foco: silencioso e app chamado para fechar', async () => { const f = fixture([true]); await f.context('turno-qa'); await f.push(chat({ mentioned: true }));
    return f.shown.length === 1 && f.shown[0].silent === true && f.messages[0]?.type === 'push-shown-in-focus' || { shown: f.shown, messages: f.messages }; });
  await check('toque no chat a frio só abre o início com o aviso', async () => { const f = fixture([]); await f.context('turno-qa'); await f.click(chat());
    return f.opened.length === 1 && f.opened[0].startsWith('/?chatNotice=') || f.opened; });
  await check('toque em chat de outra sessão não abre nada', async () => { const f = fixture([]); await f.context('outro'); await f.click(chat()); return f.opened.length === 0 || f.opened; });
  return results;
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await (engine === 'webkit' ? webkit.launch({ headless: true })
    : chromium.launch({ headless: true, executablePath: process.env.QA_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' }));
  const report = { engine, date: new Date().toISOString(), install: null, scenarios: [], errors: [] };
  try {
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', e => report.errors.push(String(e)));
    await page.goto(origin + '/');
    report.install = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return { supported: false };
      const reg = await navigator.serviceWorker.register('/offer-push-sw.js', { scope: '/' });
      const activated = navigator.serviceWorker.ready.then(r => r.active.state === 'activated' ? 'activated'
        : new Promise(done => r.active.addEventListener('statechange', () => { if (r.active.state === 'activated') done('activated'); })));
      const ready = await Promise.race([activated, new Promise(r => setTimeout(() => r('timeout'), 10000))]);
      return { supported: true, state: ready, scope: reg.scope, pushManager: 'PushManager' in window };
    });
    report.scenarios = await page.evaluate(scenarios, source);
  } finally { await browser.close(); server.close(); }
  fs.writeFileSync(path.join(__dirname, `push-sw-${engine}-results.json`), JSON.stringify(report, null, 2));
  const failed = report.scenarios.filter(s => !s.ok);
  console.log(`${engine}: instalação ${JSON.stringify(report.install)}; ${report.scenarios.length - failed.length}/${report.scenarios.length} cenários; erros JS ${report.errors.length}`);
  failed.forEach(f => console.log('FALHOU:', f.name, JSON.stringify(f.detail)));
  process.exit(failed.length || report.errors.length || report.install?.state !== 'activated' ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
