import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import vm from 'node:vm';
import { ref, watch, effectScope, nextTick } from 'vue';
const storage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k,v) => m.set(k,v), removeItem: k => m.delete(k) }; };
globalThis.sessionStorage = storage(); globalThis.localStorage = storage(); globalThis.window = new EventTarget();
const { default: api, getErrorMessage } = await import('../src/api/axios.js');
const { conversar } = await import('../src/api/peruia.js');
const { session, saveSession, clearSession } = await import('../src/state/session.js');
// Ejecutamos el script real del SFC con refs/watch reales y adaptadores de UI sin DOM.
const component = await readFile(new URL('../src/components/peruia/PeruIAChat.vue', import.meta.url), 'utf8');
const script = component.split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '');
function mount() {
  const scope = effectScope(), routes = []; let unmount;
  const context = vm.createContext({ ref, watch, nextTick, session, conversar, getErrorMessage, AbortController,
    useQuasar: () => ({ screen: { lt: { sm: false } } }), useRouter: () => ({ push: route => routes.push(route) }),
    onBeforeUnmount: fn => { unmount = fn; },
  });
  scope.run(() => vm.runInContext(script + '\nthis.exposed = { enviar, reiniciar, mensajes, enviando, texto, abierto, verEvento, verBuscador };', context));
  return { ...context.exposed, routes, unmount: () => { unmount(); scope.stop(); } };
}
const response = { datos: { disponible: true, respuesta: 'Respuesta <img src=x onerror=alert(1)>\nSegunda línea', eventos: [{ idEvento: 4, nombre: 'Evento simulado' }] } };
const calls = [];
let release, arrived;
const server = createServer(async (req,res) => {
  let raw = ''; for await (const part of req) raw += part;
  const json = (status,data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  if (req.method !== 'POST' || req.url !== '/PeruIA/chat') return json(501,{});
  const body = JSON.parse(raw); calls.push({ body, auth: req.headers.authorization });
  if (body.mensaje === 'lenta') { release = () => json(200,response); arrived?.(); return; }
  if (body.mensaje === 'caído') return json(503,{ mensaje: 'PeruIA no está disponible.', datos: { disponible: false, enlaceBuscador: '/eventos' } });
  if (body.mensaje === 'vacío') return json(200,{ datos: {} });
  if (body.mensaje === 'no disponible') return json(200,{ datos: { disponible: false, respuesta: 'Intenta más tarde', eventos: [] } });
  json(200,response);
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
api.defaults.baseURL = `http://127.0.0.1:${server.address().port}`;
const seen = [];
const interceptor = api.interceptors.request.use(config => { seen.push(config); return config; });
try {
  await test('Chat público: contrato HTTP, timeout propio, HTML escapado y enlaces locales', async () => {
    const chat = mount();
    try {
      await chat.enviar('hola <b>');
      assert.equal(calls.at(-1).body.mensaje,'hola <b>'); assert.deepEqual(calls.at(-1).body.historial,[]);
      assert.equal(calls.at(-1).auth,undefined); assert.equal(seen.at(-1).timeout,60000); assert.equal(api.defaults.timeout,15000);
      assert.equal(chat.mensajes.value[1].texto,'hola &lt;b&gt;');
      assert.match(chat.mensajes.value[2].texto,/&lt;img/); assert.match(chat.mensajes.value[2].texto,/<br>/);
      chat.abierto.value = true; chat.verEvento(4);
      assert.equal(chat.routes[0].path,'/explorar'); assert.equal(chat.routes[0].query.evento,4); assert.equal(chat.abierto.value,false);
      chat.verBuscador(); assert.equal(chat.routes[1],'/explorar');
      const count = calls.length; await chat.enviar(' '); await chat.enviar('a'.repeat(501)); assert.equal(calls.length,count);
    } finally { chat.unmount(); }
  });
  await test('Historial máximo diez, texto plano y errores fuera del contexto', async () => {
    const chat = mount();
    try {
      await chat.enviar('caído'); assert.equal(chat.mensajes.value.at(-1).buscador,true);
      await chat.enviar('hola'); assert.equal(calls.at(-1).body.historial.length,1);
      for(let i=0;i<6;i++) await chat.enviar(`pregunta ${i}`);
      const history = calls.at(-1).body.historial;
      assert.equal(history.length,10); assert.ok(history.every(m => ['usuario','asistente'].includes(m.rol) && typeof m.texto === 'string'));
      assert.ok(history.some(m => m.texto.includes('<img'))); assert.ok(history.every(m => !m.texto.includes('&lt;')));
      await chat.enviar('vacío'); assert.equal(chat.mensajes.value.at(-1).error,true);
      await chat.enviar('no disponible'); assert.equal(chat.mensajes.value.at(-1).buscador,true);
    } finally { chat.unmount(); }
  });
  await test('Sugerencias simultáneas bloqueadas y reinicio descarta respuesta pendiente', async () => {
    const chat = mount();
    try {
      const waiting = new Promise(resolve => { arrived = resolve; });
      const slow = chat.enviar('lenta'); await waiting;
      const count = calls.length; await chat.enviar('duplicado'); assert.equal(calls.length,count);
      chat.reiniciar(); assert.equal(chat.enviando.value,false); assert.equal(chat.mensajes.value.length,1);
      release(); await slow; assert.equal(chat.mensajes.value.length,1);
      await chat.enviar('otra'); assert.equal(chat.mensajes.value.length,3); assert.deepEqual(calls.at(-1).body.historial,[]);
    } finally { chat.unmount(); }
  });
  await test('Cambio de cuenta y desmontaje cancelan sin conservar historial ni insertar errores', async () => {
    const chat = mount();
    const waiting = new Promise(resolve => { arrived = resolve; });
    const slow = chat.enviar('lenta'); await waiting;
    saveSession({ idUsuario: 7, correo: 'simulacion@example.test', roles: ['Asistente'], token: `x.${Buffer.from(JSON.stringify({exp:Date.now()/1000+60})).toString('base64url')}.x` });
    release(); await slow; assert.equal(chat.mensajes.value.length,1);
    await chat.enviar('público'); assert.equal(calls.at(-1).auth,undefined);
    const waitingAgain = new Promise(resolve => { arrived = resolve; });
    const pending = chat.enviar('lenta'); await waitingAgain; chat.unmount(); release(); await pending;
    assert.equal(chat.mensajes.value.length,1); clearSession();
  });
} finally {
  api.interceptors.request.eject(interceptor); clearSession(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
