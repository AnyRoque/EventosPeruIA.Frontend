import api from './axios.js';
import { eventFromDto } from './events.js';

function interests(value) {
  if (!Array.isArray(value) || value.some(i => !Number.isInteger(i.idInteres) || typeof i.nombre !== 'string'))
    throw new Error('No se pudieron leer los intereses.');
  return value;
}
export async function getRecommendations(signal) {
  const { data } = await api.get('/Recomendacion', { signal });
  const result = data.datos;
  if (!Array.isArray(result?.eventos) || typeof result.esPopular !== 'boolean')
    throw new Error('No se pudieron leer las recomendaciones.');
  return { ...result, eventos: result.eventos.map(eventFromDto) };
}
export async function getInterestOptions(signal) {
  const { data } = await api.get('/Recomendacion/intereses', { signal });
  return interests(data);
}
export async function getMyInterests(signal) {
  const { data } = await api.get('/Recomendacion/mis-intereses', { signal });
  return interests(data.datos);
}
export function validateInterests(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 5) return 'Selecciona entre 1 y 5 intereses.';
  if (ids.some(id => !Number.isInteger(id) || id <= 0) || new Set(ids).size !== ids.length)
    return 'Selecciona intereses válidos sin repetir.';
  return '';
}
export async function saveMyInterests(ids) {
  const error = validateInterests(ids); if (error) throw new Error(error);
  const { data } = await api.put('/Recomendacion/mis-intereses', { idIntereses: [...ids] });
  return interests(data.datos);
}
