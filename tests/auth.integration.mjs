// Prueba real contra la API local. Requiere las cuentas de EventosPeruIA_DatosPrueba.sql.
import assert from "node:assert/strict";
import { test } from "node:test";
const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
};
globalThis.sessionStorage = memoryStorage();
globalThis.localStorage = memoryStorage();
globalThis.window = new EventTarget();
const { default: api, getErrorMessage } = await import("../src/api/axios.js");
const { signIn } = await import("../src/api/auth.js");
const { session, canOrganize, saveSession, clearSession, tokenExpiresAt } =
  await import("../src/state/session.js");
api.defaults.baseURL = "http://localhost:5166/api";
const credentials = (email) => ({
  correo: ({ asistente: "maria.quispe@gmail.com", organizador: "carlos.mendoza@gmail.com", suspendido: "pedro.salazar@gmail.com" })[email],
  password: "Prueba123",
});

await test("Perfil sin sesión: 401", async () => {
  await assert.rejects(
    api.get("/Usuario/perfil"),
    (error) => error.response?.status === 401,
  );
});
await test("Login incorrecto: 401 y mensaje legible", async () => {
  await assert.rejects(
    signIn({ ...credentials("asistente"), password: "Incorrecta123" }),
    (error) =>
      error.response?.status === 401 &&
      getErrorMessage(error).includes("incorrectos"),
  );
  assert.equal(session.value, null);
});
await test("Cuenta suspendida: 403", async () => {
  await assert.rejects(
    signIn(credentials("suspendido")),
    (error) => error.response?.status === 403,
  );
});
await test("Asistente: login, perfil con Bearer automático y acceso de organizador denegado", async () => {
  await signIn(credentials("asistente"));
  assert.ok(session.value.roles.includes("Asistente"));
  assert.equal(canOrganize.value, false);
  assert.ok(tokenExpiresAt(session.value.token) > Date.now());
  const result = await api.get("/Usuario/perfil");
  assert.equal(result.data.datos.correo, credentials("asistente").correo);
  await assert.rejects(
    api.get("/Evento/mis-eventos"),
    (error) => error.response?.status === 403,
  );
  assert.ok(session.value, "Un 403 no cierra la sesión");
});
await test("Un 401 del formulario de login no borra una sesión ya abierta", async () => {
  const token = session.value.token;
  await assert.rejects(
    signIn({ ...credentials("asistente"), password: "Incorrecta123" }),
  );
  assert.equal(session.value.token, token);
});
await test("Organizador: permiso verificado por el perfil real", async () => {
  clearSession();
  await signIn(credentials("organizador"));
  assert.equal(canOrganize.value, true);
  assert.equal((await api.get("/Evento/mis-eventos")).status, 200);
  const persisted = JSON.parse(sessionStorage.getItem("eventos-session"));
  assert.equal(persisted.password, undefined);
});
await test("Token rechazado por el servidor: elimina la sesión", async () => {
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString("base64url");
  saveSession({
    correo: "ficticio@example.test",
    token: "invalid." + payload + ".invalid",
  });
  await assert.rejects(
    api.get("/Usuario/perfil"),
    (error) => error.response?.status === 401,
  );
  assert.equal(session.value, null);
  assert.equal(sessionStorage.getItem("eventos-session"), null);
});
await test("Vencimiento automático y cierre explícito", async () => {
  let expired = false;
  window.addEventListener(
    "eventos:session-expired",
    () => {
      expired = true;
    },
    { once: true },
  );
  const payload = Buffer.from(
    JSON.stringify({ exp: (Date.now() + 100) / 1000 }),
  ).toString("base64url");
  saveSession({
    correo: "timer@example.test",
    token: "test." + payload + ".test",
  });
  await new Promise((resolve) => setTimeout(resolve, 160));
  assert.equal(session.value, null);
  assert.equal(expired, true);
  assert.throws(() =>
    saveSession({ correo: "test@example.test", token: "roto" }),
  );
  clearSession();
  assert.equal(sessionStorage.getItem("eventos-session"), null);
});
