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
const { default: api, getFieldErrors } = await import("../src/api/axios.js");
const { registerAccount, signIn } = await import("../src/api/auth.js");
const { clearSession } =
  await import("../src/state/session.js");
const { adultRule, phoneRule, nameRule, registrationPayload } =
  await import("../src/utils/registration.js");
api.defaults.baseURL = "http://localhost:5166/api";
const suffix = Date.now();
const form = {
  nombre: "Prueba",
  apellido: "Registro",
  correo: "maria.quispe@gmail.com",
  celular: "900000001",
  fechaNacimiento: "1999-04-15",
  departamento: "Lima",
  distrito: "Miraflores",
  password: "Prueba123",
  confirmarPassword: "Prueba123",
  perfil: "Comprar",
  nombreOrganizador: "",
  aceptaTerminos: true,
};
const payload = (patch) => registrationPayload({ ...form, ...patch });

await test("Edad: cumpleaños 18, menor de edad, fecha imposible y año bisiesto", () => {
  assert.equal(adultRule("2008-11-19", new Date(2026, 10, 19)), true);
  assert.notEqual(adultRule("2008-11-20", new Date(2026, 10, 19)), true);
  assert.notEqual(adultRule("2000-02-31", new Date(2026, 10, 19)), true);
  assert.equal(adultRule("2008-02-29", new Date(2026, 1, 28)), true);
  assert.notEqual(phoneRule("123456789"), true);
  assert.notEqual(nameRule("12"), true);
});
await test("Registro sin aceptar términos: rechazado por la API", async () => {
  await assert.rejects(
    registerAccount(payload({ aceptaTerminos: false })),
    (e) => e.response?.status === 400 && !!getFieldErrors(e).aceptaterminos,
  );
});
await test("Contraseñas distintas: validación de campo del servidor", async () => {
  await assert.rejects(
    registerAccount(payload({ confirmarPassword: "Otra1234" })),
    (e) => e.response?.status === 400 && !!getFieldErrors(e).confirmarpassword,
  );
});
await test("Menor de edad: rechazado antes de crear la cuenta", async () => {
  await assert.rejects(
    registerAccount(payload({ fechaNacimiento: "2020-01-01" })),
    (e) =>
      e.response?.status === 400 &&
      e.response.data.mensaje.includes("mayor de edad"),
  );
});
await test("Correo existente: mensaje de duplicado", async () => {
  await signIn({ correo: form.correo, password: form.password }); clearSession();
  await assert.rejects(
    registerAccount(payload({})),
    (e) =>
      e.response?.status === 400 &&
      e.response.data.mensaje.includes("ya está registrado"),
  );
});
await test("Organizador sin nombre: rechazado", async () => {
  await assert.rejects(
    registerAccount(
      payload({
        correo: "missing-" + suffix + "@example.test",
        perfil: "Publicar",
      }),
    ),
    (e) => e.response?.status === 400,
  );
});
