import { computed, ref } from "vue";
const storageKey = "eventos-session";
let expirationTimer;

export function tokenExpiresAt(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(
      atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")),
    );
    return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}
function readSession() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey));
    if (stored?.correo && tokenExpiresAt(stored.token) > Date.now())
      return stored;
  } catch {
    /* Una sesión dañada no debe impedir abrir la aplicación. */
  }
  sessionStorage.removeItem(storageKey);
  return null;
}
export const session = ref(readSession());
export const sessionVerified = ref(false);
export const canAdminister = computed(
  () => sessionVerified.value && session.value?.roles?.includes("Administrador"),
);
export const canOrganize = computed(
  () => sessionVerified.value && session.value?.roles?.includes("Organizador"),
);
export function isSessionActive() {
  return !!session.value && tokenExpiresAt(session.value.token) > Date.now();
}
export function clearSession() {
  clearTimeout(expirationTimer);
  session.value = null;
  sessionVerified.value = false;
  sessionStorage.removeItem(storageKey);
  localStorage.removeItem("token");
  localStorage.removeItem("userEmail");
}
export function expireSession() {
  const hadSession = !!session.value;
  clearSession();
  if (hadSession) window.dispatchEvent(new Event("eventos:session-expired"));
}
function scheduleExpiration() {
  clearTimeout(expirationTimer);
  if (!session.value) return;
  const remaining = tokenExpiresAt(session.value.token) - Date.now();
  if (remaining <= 0) {
    expireSession();
    return;
  }
  expirationTimer = setTimeout(
    scheduleExpiration,
    Math.min(remaining, 2147483647),
  );
  expirationTimer.unref?.();
}
export function saveSession(user, verified = false) {
  if (!user?.correo || tokenExpiresAt(user.token) <= Date.now()) {
    throw new Error(
      "El servidor devolvió una sesión inválida. Vuelve a iniciar sesión.",
    );
  }
  // Solo persistimos lo necesario para la sesión, nunca contraseñas.
  session.value = {
    token: user.token,
    idUsuario: user.idUsuario,
    nombre: user.nombre,
    apellido: user.apellido,
    correo: user.correo,
    nombreOrganizador: user.nombreOrganizador,
    roles: Array.isArray(user.roles) ? user.roles : [],
  };
  sessionVerified.value = verified;
  sessionStorage.setItem(storageKey, JSON.stringify(session.value));
  scheduleExpiration();
}
window.addEventListener("focus", () => {
  if (session.value && !isSessionActive()) expireSession();
});
scheduleExpiration();
