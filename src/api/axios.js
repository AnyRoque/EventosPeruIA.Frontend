import axios from "axios";
import { session, isSessionActive, expireSession } from "../state/session.js";

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || "/api",
  timeout: 15000,
});
api.interceptors.request.use((config) => {
  if (!config.skipAuth && session.value) {
    if (!isSessionActive()) {
      expireSession();
      return Promise.reject(
        new Error("Tu sesión venció. Inicia sesión nuevamente."),
      );
    }
    config.headers.Authorization = "Bearer " + session.value.token;
  }
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const sentToken = error.config?.headers?.Authorization;
    // Un 401 del login no invalida otra sesión, ni una respuesta antigua una sesión nueva.
    if (
      error.response?.status === 401 &&
      sentToken &&
      sentToken === "Bearer " + session.value?.token
    ) {
      expireSession();
    }
    return Promise.reject(error);
  },
);
export function getFieldErrors(error) {
  const errors = error.response?.data?.errores || error.response?.data?.errors;
  if (!errors || typeof errors !== "object") return {};
  return Object.fromEntries(
    Object.entries(errors).map(([key, value]) => [
      key.split(".").pop().toLowerCase(),
      Array.isArray(value) ? value.join(" ") : String(value),
    ]),
  );
}
export function getErrorMessage(error) {
  if (error.response?.data?.mensaje) return error.response.data.mensaje;
  if (error.response?.status === 401)
    return "Tu sesión venció. Inicia sesión nuevamente.";
  if (error.response?.status === 403)
    return "No tienes permisos para realizar esta acción.";
  if (error.response?.status >= 500)
    return "El servidor no pudo completar la solicitud. Inténtalo nuevamente.";
  if (error.code === "ECONNABORTED")
    return "El servidor está tardando en responder. Inténtalo nuevamente.";
  if (error.isAxiosError && !error.response)
    return "No pudimos conectar con el servidor. Comprueba tu conexión e inténtalo nuevamente.";
  return error.message || "No se pudo completar la solicitud.";
}
export default api;
