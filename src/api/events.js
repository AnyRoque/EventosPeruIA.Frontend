import api from "./axios.js";
import { eventImageUrl } from "../utils/eventImages.js";

// Adaptamos los DTO del backend al modelo visual compartido por las tarjetas.
export function eventFromDto(dto) {
  return {
    ...dto,
    id: dto.idEvento,
    titulo: dto.nombre,
    fecha: dto.fechaHoraInicio,
    ciudad: dto.departamento,
    lugar: dto.direccion || dto.distrito,
    cupos: dto.cuposDisponibles,
    imagen: eventImageUrl(dto.imagenUrl, api.defaults.baseURL),
  };
}

export async function getCategories(signal) {
  const { data } = await api.get("/Categoria", { signal, skipAuth: true });
  if (!Array.isArray(data)) throw new Error("No se pudieron leer las categorías.");
  return data;
}

export async function searchEvents(filters = {}, signal) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) =>
    value !== "" && value !== null && value !== undefined,
  ));
  const { data } = await api.get("/Evento", { params, signal, skipAuth: true });
  if (!Array.isArray(data.datos?.items)) throw new Error("No se pudo leer el catálogo de eventos.");
  return { ...data.datos, items: data.datos.items.map(eventFromDto) };
}

export async function getEventDetail(id, signal) {
  // El JWT es opcional: permite mostrar las entradas del usuario y si es el organizador.
  const { data } = await api.get(`/Evento/${id}`, { signal });
  if (!data.datos?.idEvento) throw new Error("No se pudo leer el detalle del evento.");
  return eventFromDto(data.datos);
}

export async function getEventAvailability(id, signal) {
  const { data } = await api.get(`/Evento/${id}/disponibilidad`, { signal, skipAuth: true });
  return data.datos;
}
