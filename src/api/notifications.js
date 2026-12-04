import api from './axios.js';

export async function getNotifications({ pagina = 1, soloNoLeidas = false } = {}, signal) {
  const { data } = await api.get('/Notificacion', { params: { pagina, soloNoLeidas }, signal });
  if (!Array.isArray(data?.items)) throw new Error('No se pudieron leer las notificaciones.');
  return data;
}
export async function getUnreadCount(signal) {
  const { data } = await api.get('/Notificacion/no-leidas', { signal });
  if (!Number.isInteger(data?.noLeidas) || data.noLeidas < 0) throw new Error('No se pudo leer el contador de notificaciones.');
  return data.noLeidas;
}
export async function markNotificationRead(id) {
  return (await api.patch(`/Notificacion/${id}/leer`)).data;
}
export async function markAllNotificationsRead() {
  return (await api.patch('/Notificacion/leer-todas')).data;
}
