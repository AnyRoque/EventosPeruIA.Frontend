import { reactive } from 'vue';
import { session, canAdminister } from './session.js';
import { getAdminCategories, saveCategory, changeCategoryStatus, categoryError } from '../api/categories.js';
import { getErrorMessage } from '../api/axios.js';

export function createCategoriesState() {
  const state = reactive({ items: [], loading: false, busy: false, error: '', actionError: '', success: '' });
  let controller, generation = 0, disposed = false;
  const current = token => !disposed && canAdminister.value && token === session.value?.token;
  async function load() {
    controller?.abort(); controller = new AbortController(); const request = controller;
    const version = ++generation, token = session.value?.token;
    state.items = []; state.error = ''; state.loading = false;
    if (!current(token)) return;
    state.loading = true;
    try {
      const rows = await getAdminCategories(request.signal);
      if (version === generation && current(token)) state.items = rows;
    } catch (err) { if (version === generation && current(token)) state.error = getErrorMessage(err); }
    finally { if (version === generation) state.loading = false; }
  }
  async function run(operation) {
    if (state.busy || state.loading || !canAdminister.value || disposed) return false;
    const token = session.value?.token;
    state.busy = true; state.actionError = ''; state.success = ''; let ok = false;
    try {
      const result = await operation();
      if (current(token)) { state.success = result.mensaje || 'Categoría guardada.'; ok = true; }
    } catch (err) {
      if (current(token)) state.actionError = `${getErrorMessage(err)} Revisa la lista actualizada antes de volver a guardar.`;
    } finally {
      if (current(token)) await load();
      state.busy = false;
    }
    return ok;
  }
  async function save(id, input) {
    const invalid = categoryError(input);
    if (invalid) { state.actionError = invalid; return false; }
    return run(() => saveCategory(id, input));
  }
  async function change(item, action, confirmed = false) {
    if (!confirmed || !(action === 'desactivar' && item.estado === 'Activa' || action === 'reactivar' && item.estado === 'Inactiva')) return false;
    if (action === 'desactivar' && state.items.filter(row => row.estado === 'Activa').length <= 1) {
      state.actionError = 'Debe existir al menos una categoría activa.'; return false;
    }
    return run(() => changeCategoryStatus(item.idCategoria, action, true));
  }
  function reset() { state.actionError = ''; state.success = ''; return load(); }
  function dispose() { disposed = true; ++generation; controller?.abort(); }
  return { state, load, save, change, reset, dispose };
}
