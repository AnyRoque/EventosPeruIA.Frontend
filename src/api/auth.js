import api from "./axios.js";
import {
  session,
  sessionVerified,
  saveSession,
  clearSession,
} from "../state/session.js";
let profileRequest;
export async function verifySession() {
  if (!session.value) return null;
  if (sessionVerified.value) return session.value;
  const token = session.value.token;
  if (profileRequest?.token === token) return profileRequest.promise;
  const promise = (async () => {
    const { data } = await api.get("/Usuario/perfil");
    if (!data.datos?.correo || !Array.isArray(data.datos.roles)) {
      throw new Error("No pudimos verificar los datos de tu cuenta.");
    }
    if (session.value?.token !== token) return null;
    saveSession({ ...data.datos, token }, true);
    return session.value;
  })();
  profileRequest = { token, promise };
  try {
    return await promise;
  } finally {
    if (profileRequest?.promise === promise) profileRequest = null;
  }
}
export async function signIn(credentials) {
  const { data } = await api.post("/Usuario/login", credentials, {
    skipAuth: true,
  });
  saveSession(data.datos);
  try {
    return await verifySession();
  } catch (error) {
    clearSession();
    throw error;
  }
}
export async function registerAccount(payload) {
  const response = await api.post("/Usuario/registro", payload, {
    skipAuth: true,
  });
  if (response.status !== 201)
    throw new Error("El servidor no confirmó la creación de la cuenta.");
  return response.data;
}

// US-01: un comprador activa «Quiero publicar eventos» desde su perfil, sin crear otra cuenta.
// La API devuelve un token nuevo que ya incluye el rol Organizador.
export async function getProfile(signal) {
  const { data } = await api.get("/Usuario/perfil", { signal });
  return data.datos;
}
export async function activateOrganizer(nombreOrganizador) {
  const { data } = await api.post("/Usuario/activar-organizador", { nombreOrganizador });
  saveSession(data.datos);
  await verifySession();
  return data.mensaje;
}
