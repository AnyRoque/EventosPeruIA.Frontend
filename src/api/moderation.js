import api from './axios.js';

function resource(kind) {
  if (!['eventos', 'usuarios', 'resenas', 'historial'].includes(kind)) throw new Error('Sección de moderación inválida.');
  return kind;
}
export async function getModeration(kind, filters = {}, signal) {
  const params = { pagina: filters.pagina || 1 };
  if (kind === 'historial') {
    const invalid = historyFilterError(filters); if (invalid) throw new Error(invalid);
    for (const key of ['accion', 'desde', 'hasta']) if (filters[key]) params[key] = filters[key];
  } else {
    if (filters.buscar?.trim()) params.buscar = filters.buscar.trim();
    if (filters.estado) params.estado = filters.estado;
  }
  const { data } = await api.get(`/Moderacion/${resource(kind)}`, { params, signal });
  if (!Array.isArray(data.datos?.items) || !Number.isInteger(data.datos.totalPaginas))
    throw new Error('No se pudo leer la lista de moderación.');
  return data.datos;
}
export const historyActions = [
  { value: 'SuspenderEvento', label: 'Suspensión de evento' },
  { value: 'ReactivarEvento', label: 'Reactivación de evento' },
  { value: 'SuspenderUsuario', label: 'Suspensión de usuario' },
  { value: 'ReactivarUsuario', label: 'Reactivación de usuario' },
  { value: 'OcultarResena', label: 'Ocultamiento de reseña' },
];
export const historyActionLabel = action => historyActions.find(item => item.value === action)?.label || action;
export function historyFilterError({ accion = '', desde = '', hasta = '' } = {}) {
  if (accion && !historyActions.some(item => item.value === accion)) return 'Selecciona una acción válida.';
  for (const value of [desde, hasta]) {
    if (!value) continue;
    const date = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value || value < '0001-01-01' || value > '9999-12-30')
      return 'Ingresa una fecha válida entre 01/01/0001 y 30/12/9999.';
  }
  if (desde && hasta && hasta < desde) return 'La fecha final debe ser mayor o igual a la fecha inicial.';
  return '';
}
export function reasonError(action, reason) {
  const text = String(reason || '').trim();
  if (text.length > 500) return 'El motivo debe tener como máximo 500 caracteres.';
  if (['suspender', 'ocultar'].includes(action) && text.length < 10) return 'Escribe un motivo de 10 a 500 caracteres.';
  if (action === 'reactivar' && text.length > 0 && text.length < 10) return 'Deja el motivo vacío o escribe al menos 10 caracteres.';
  return '';
}
export function allowedActions(kind, item, userId) {
  if (kind === 'eventos') return { suspend: item.puedeSuspender === true, reactivate: item.puedeReactivar === true };
  if (kind === 'resenas') return { hide: item.estado === 'Visible' };
  if (kind !== 'usuarios') return {};
  return { suspend: item.estado === 'Activo' && item.idUsuario !== userId, reactivate: item.estado === 'Suspendido' };
}
export async function moderate(kind, id, action, reason) {
  resource(kind);
  if (kind === 'historial') throw new Error('El historial es de solo lectura.');
  if (!Number.isInteger(id) || id <= 0 || !(kind === 'resenas' ? ['ocultar'] : ['suspender', 'reactivar']).includes(action)) throw new Error('Acción inválida.');
  const invalid = reasonError(action, reason); if (invalid) throw new Error(invalid);
  const { data } = await api.patch(`/Moderacion/${kind}/${id}/${action}`, { motivo: String(reason || '').trim() || null });
  return data;
}
