import api from './axios.js';

// US-12 Calificación y reseñas de eventos
export async function getResenas(idEvento, signal) {
  const { data } = await api.get(`/Resena/evento/${idEvento}`, { signal, skipAuth: true });
  const datos = data?.datos;
  if (!datos || !Array.isArray(datos.resenas)) throw new Error('No se pudieron leer las reseñas del evento.');
  return datos;
}
export async function crearResena({ idEvento, calificacion, comentario }) {
  return (await api.post('/Resena', { idEvento, calificacion, comentario: comentario.trim() })).data;
}
export async function editarResena(idResena, { calificacion, comentario }) {
  return (await api.put(`/Resena/${idResena}`, { calificacion, comentario: comentario.trim() })).data;
}
export async function eliminarResena(idResena) {
  return (await api.delete(`/Resena/${idResena}`)).data;
}
