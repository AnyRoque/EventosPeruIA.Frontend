import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.sessionStorage = { getItem: () => null, removeItem: () => {} };
globalThis.window = new EventTarget();
const { getHomeEvents } = await import('../src/api/home.js');
const past = { id: 1, fecha: '2026-11-18T12:00:00' };
const future = id => ({ id, fecha: '2026-11-25T12:00:00' });
const now = new Date('2026-11-19T12:00:00').getTime();
test('Inicio conserva el total del catálogo y busca próximos más allá de la primera página', async () => {
  const calls = [];
  const pages = [
    { total: 30, totalPaginas: 3, items: [past, { ...past, id: 2 }, future(3)] },
    { items: [future(4), future(5)] },
  ];
  const result = await getHomeEvents(undefined, async params => { calls.push(params.pagina || 1); return pages[(params.pagina || 1) - 1]; }, now);
  assert.equal(result.total, 30);
  assert.deepEqual(result.featured.map(e => e.id), [1, 2, 3]);
  assert.deepEqual(result.upcoming.map(e => e.id), [3, 4, 5]);
  assert.deepEqual(calls, [1, 2]);
});
test('Catálogo vacío: portada y próximos vacíos', async () => {
  assert.deepEqual(await getHomeEvents(undefined, async () => ({total:0,totalPaginas:0,items:[]}), now), {total:0,featured:[],upcoming:[]});
});
test('Error del servidor: se propaga sin reemplazarlo por datos demo', async () => {
  await assert.rejects(getHomeEvents(undefined, async () => { throw new Error('Sin conexión'); }), /Sin conexión/);
});
