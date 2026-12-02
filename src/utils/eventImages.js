// Las rutas locales de la API pasan por el proxy; una API externa necesita su host.
export function eventImageUrl(value, apiBase = "/api") {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (/^https?:\/\//i.test(apiBase)) return new URL(value, apiBase).href;
  return value;
}
