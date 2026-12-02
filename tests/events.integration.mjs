// API local real: solo consultas públicas, sin crear registros ni visitas.
import assert from "node:assert/strict";
import { test } from "node:test";
const memoryStorage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
};
globalThis.sessionStorage = memoryStorage();
globalThis.localStorage = memoryStorage();
globalThis.window = new EventTarget();
const { default: api } = await import("../src/api/axios.js");
const { searchEvents, getCategories, getEventDetail, getEventAvailability } = await import("../src/api/events.js");


api.defaults.baseURL = process.env.EVENTOS_API_URL || "http://localhost:5166/api";
let catalog, categories, first;

await test("Catálogo público: paginación y tarjetas mapeadas desde datos reales", async () => {
  catalog = await searchEvents();
  assert.ok(catalog.items.length > 0, "Se requiere al menos un evento publicado vigente en la BD local.");
  assert.equal(catalog.pagina, 1);
  assert.equal(catalog.tamanoPagina, 12);
  assert.equal(catalog.totalPaginas, Math.ceil(catalog.total / 12));
  for (const event of catalog.items) {
    assert.equal(event.id, event.idEvento);
    assert.equal(event.titulo, event.nombre);
    assert.equal(event.cupos, event.cuposDisponibles);
    assert.ok(Number.isFinite(event.precio));
  }
  first = catalog.items[0];
});
await test("Categorías reales y filtro por categoría", async () => {
  categories = await getCategories();
  const category = categories.find(item => item.nombre === first.categoria);
  assert.ok(category);
  const result = await searchEvents({ idCategoria: category.idCategoria });
  assert.ok(result.items.length > 0);
  assert.ok(result.items.every(item => item.categoria === category.nombre));
});
await test("Búsqueda sin tildes y filtros combinados de lugar y fechas", async () => {
  const day = first.fecha.slice(0, 10);
  const palabra = first.titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const result = await searchEvents({ palabra, departamento: first.departamento, distrito: first.distrito, desde: day, hasta: day });
  assert.ok(result.items.some(item => item.id === first.id));
  assert.ok(result.items.every(item => item.departamento === first.departamento && item.distrito === first.distrito && item.fecha.slice(0, 10) === day));
});
await test("Búsqueda sin coincidencias devuelve cero, no datos demo", async () => {
  const result = await searchEvents({ palabra: "zzzzsincoincidenciascatalogo987654321" });
  assert.equal(result.total, 0);
  assert.deepEqual(result.items, []);
});
await test("Páginas posteriores no repiten la primera página", async () => {
  const second = await searchEvents({ pagina: 2 });
  assert.equal(second.pagina, 2);
  assert.equal(second.total, catalog.total);
  assert.ok(second.items.every(item => !catalog.items.some(previous => previous.id === item.id)));
  const beyond = await searchEvents({ pagina: catalog.totalPaginas + 1 });
  assert.deepEqual(beyond.items, []);
});
await test("API rechaza palabra corta, fechas invertidas y página inválida", async () => {
  for (const filters of [{ palabra: "ab" }, { desde: "2026-12-31", hasta: "2026-01-01" }, { pagina: 0 }]) {
    await assert.rejects(searchEvents(filters), error => error.response?.status === 400);
  }
});
await test("Detalle público y disponibilidad coinciden con el evento seleccionado", async () => {
  const detail = await getEventDetail(first.id);
  const availability = await getEventAvailability(first.id);
  assert.equal(detail.id, first.id);
  assert.equal(detail.titulo, first.titulo);
  assert.ok(detail.descripcion && detail.organizador && detail.direccion);
  assert.equal(detail.cupos, availability.cuposDisponibles);
  assert.equal(detail.precio, first.precio);
  assert.equal(availability.idEvento, first.id);
  assert.equal(detail.misEntradas, 0);
});
await test("Evento inexistente: detalle y disponibilidad devuelven 404", async () => {
  await assert.rejects(getEventDetail(2147483647), error => error.response?.status === 404);
  await assert.rejects(getEventAvailability(2147483647), error => error.response?.status === 404);
});
