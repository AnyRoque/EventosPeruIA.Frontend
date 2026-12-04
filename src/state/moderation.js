import { reactive } from 'vue';
import { session, canAdminister } from './session.js';
import { getModeration, moderate, allowedActions, reasonError } from '../api/moderation.js';
import { getErrorMessage } from '../api/axios.js';

export function createModerationState() {
  const state = reactive({ kind: 'eventos', buscar: '', estado: '', accion: '', desde: '', hasta: '', page: 1, items: [], total: 0, pages: 0,
    loading: false, busy: false, error: '', actionError: '', success: '' });
  let controller, generation = 0, disposed = false;
  const active = (version, token) => !disposed && version === generation && token === session.value?.token && canAdminister.value;
  async function load() {
    controller?.abort(); controller = new AbortController(); const current = controller;
    const version = ++generation, token = session.value?.token;
    state.items = []; state.total = 0; state.pages = 0; state.error = ''; state.loading = false;
    if (!canAdminister.value) return;
    state.loading = true;
    try {
      let data = await getModeration(state.kind, { buscar: state.buscar, estado: state.estado, accion: state.accion, desde: state.desde, hasta: state.hasta, pagina: state.page }, current.signal);
      if (!active(version, token)) return;
      if (state.page > Math.max(1, data.totalPaginas)) {
        state.page = Math.max(1, data.totalPaginas);
        data = await getModeration(state.kind, { buscar: state.buscar, estado: state.estado, accion: state.accion, desde: state.desde, hasta: state.hasta, pagina: state.page }, current.signal);
      }
      if (active(version, token)) { state.items = data.items; state.total = data.total; state.pages = data.totalPaginas; }
    } catch (err) { if (active(version, token)) state.error = getErrorMessage(err); }
    finally { if (version === generation) state.loading = false; }
  }
  async function apply(item, action, reason) {
    if (state.busy || state.loading || !canAdminister.value) return false;
    state.actionError = ''; state.success = '';
    const rules = allowedActions(state.kind, item, session.value?.idUsuario);
    if (!({ suspender: rules.suspend, reactivar: rules.reactivate, ocultar: rules.hide })[action]) { state.actionError = 'Esta acción no está disponible para este registro.'; return false; }
    const invalid = reasonError(action, reason); if (invalid) { state.actionError = invalid; return false; }
    const token = session.value?.token, kind = state.kind;
    state.busy = true; let ok = false;
    try {
      const data = await moderate(kind, kind === 'eventos' ? item.idEvento : kind === 'resenas' ? item.idResena : item.idUsuario, action, reason);
      if (!disposed && token === session.value?.token) { state.success = data.mensaje || 'Estado actualizado.'; ok = true; }
    } catch (err) {
      if (!disposed && token === session.value?.token) state.actionError = `${getErrorMessage(err)} Revisa el estado actualizado antes de volver a intentar.`;
    } finally {
      if (!disposed && token === session.value?.token) await load();
      state.busy = false;
    }
    return ok;
  }
  function reset() { state.page = 1; state.buscar = ''; state.estado = ''; state.accion = ''; state.desde = ''; state.hasta = ''; state.actionError = ''; state.success = ''; return load(); }
  function dispose() { disposed = true; ++generation; controller?.abort(); }
  return { state, load, apply, reset, dispose };
}
