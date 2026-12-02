import { searchEvents } from "./events.js";

// El catálogo se ordena por fecha desde el backend. No hay ranking de destacados:
// la portada presenta los primeros tres y los próximos que todavía no empiezan.
export async function getHomeEvents(signal, search = searchEvents, now = Date.now()) {
  const first = await search({}, signal);
  const upcoming = first.items.filter(event => new Date(event.fecha).getTime() > now);
  for (let page = 2; upcoming.length < 3 && page <= first.totalPaginas; page++) {
    const next = await search({ pagina: page }, signal);
    upcoming.push(...next.items.filter(event => new Date(event.fecha).getTime() > now));
  }
  return { total: first.total, featured: first.items.slice(0, 3), upcoming: upcoming.slice(0, 3) };
}
