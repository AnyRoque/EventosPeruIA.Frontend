import api from './axios.js';

export async function getMyEvents(signal) {
  const { data } = await api.get('/Evento/mis-eventos', { signal });
  if (!Array.isArray(data)) throw new Error('No se pudo leer tu lista de eventos.');
  return data;
}
export async function saveEvent(id, payload) {
  const response = id ? await api.put(`/Evento/${id}`, payload) : await api.post('/Evento', payload);
  return response.data;
}
export async function publishEvent(id) {
  return (await api.patch(`/Evento/${id}/publicar`)).data;
}
export async function getCancellationSummary(id, signal) {
  return (await api.get(`/Evento/${id}/resumen-cancelacion`, { signal })).data.datos;
}
export async function cancelEvent(id, motivo) {
  return (await api.post(`/Evento/${id}/cancelar`, { motivo })).data;
}
export async function uploadEventImage(id, file) {
  const body = new FormData();
  body.append('imagen', file);
  return (await api.post(`/Evento/${id}/imagen`, body)).data;
}
export async function removeEventImage(id) {
  return (await api.delete(`/Evento/${id}/imagen`)).data;
}
