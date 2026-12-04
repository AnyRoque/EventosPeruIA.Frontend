import api from './axios.js';

export function categoryError(input) {
  const nombre = String(input.nombre || '').trim();
  if (nombre.length < 3 || nombre.length > 80) return 'El nombre debe tener entre 3 y 80 caracteres.';
  if (String(input.descripcion || '').trim().length > 250) return 'La descripción puede tener como máximo 250 caracteres.';
  return '';
}
export async function getAdminCategories(signal) {
  const { data } = await api.get('/Categoria/admin', { signal });
  if (!Array.isArray(data)) throw new Error('No se pudo leer la lista de categorías.');
  return data;
}
export async function saveCategory(id, input) {
  const invalid = categoryError(input); if (invalid) throw new Error(invalid);
  const payload = { nombre: input.nombre.trim(), descripcion: input.descripcion?.trim() || null };
  if (id != null && (!Number.isInteger(id) || id <= 0)) throw new Error('Categoría inválida.');
  const { data } = id == null ? await api.post('/Categoria', payload) : await api.put(`/Categoria/${id}`, payload);
  return data;
}
export async function changeCategoryStatus(id, action, confirmed = false) {
  if (!Number.isInteger(id) || id <= 0 || !['desactivar', 'reactivar'].includes(action)) throw new Error('Acción inválida.');
  if (!confirmed) throw new Error('Confirma el cambio de estado antes de continuar.');
  const { data } = await api.patch(`/Categoria/${id}/${action}`, null, { params: action === 'desactivar' ? { confirmar: true } : undefined });
  return data;
}
