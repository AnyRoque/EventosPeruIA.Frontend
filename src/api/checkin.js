import api from './axios.js';

export function checkInCodeError(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || '').trim())
    ? '' : 'Ingresa el código completo de la entrada (36 caracteres, incluidos los guiones).';
}
export async function getCheckInEvents(signal) {
  const { data } = await api.get('/CheckIn/eventos', { signal });
  if (!Array.isArray(data)) throw new Error('No se pudo leer la lista de eventos para check-in.');
  return data;
}
export async function getCheckInSummary(id, signal) {
  const { data } = await api.get(`/CheckIn/${id}/resumen`, { signal });
  if (!data.datos || !Array.isArray(data.datos.ultimosIngresos) || !Number.isInteger(data.datos.ingresados) || !Number.isInteger(data.datos.vendidas))
    throw new Error('No se pudo leer el resumen de ingresos.');
  return data.datos;
}
export async function validateCheckIn(idEvento, codigo) {
  if (!Number.isInteger(idEvento) || idEvento <= 0) throw new Error('Selecciona un evento.');
  const invalid = checkInCodeError(codigo); if (invalid) throw new Error(invalid);
  let response;
  try { response = await api.post('/CheckIn/validar', { idEvento, codigo: codigo.trim() }); }
  catch (err) {
    // Fuera de horario devuelve 400 con permitido=false; es un rechazo confirmado.
    if (err.response?.status === 400 && err.response.data?.datos?.permitido === false) return err.response.data.datos;
    throw err;
  }
  if (typeof response.data.datos?.permitido !== 'boolean') throw new Error('El servidor no confirmó el resultado del ingreso.');
  return response.data.datos;
}
