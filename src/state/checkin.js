import { reactive } from 'vue';
import { session, canOrganize } from './session.js';
import { getCheckInEvents, getCheckInSummary, validateCheckIn, checkInCodeError } from '../api/checkin.js';
import { getErrorMessage } from '../api/axios.js';

export function createCheckInState() {
  const state = reactive({ events: [], eventId: null, summary: null, loading: false, summaryLoading: false,
    busy: false, error: '', summaryError: '', validationError: '', result: null });
  let eventsRequest, summaryRequest, eventsVersion = 0, summaryVersion = 0, disposed = false;
  const current = token => !disposed && canOrganize.value && token === session.value?.token;
  async function loadEvents() {
    if (state.busy) return;
    eventsRequest?.abort(); eventsRequest = new AbortController(); const request = eventsRequest;
    const version = ++eventsVersion, token = session.value?.token, previousId = state.eventId;
    state.events = []; state.error = ''; state.loading = false;
    await selectEvent(null);
    if (!current(token)) return;
    state.loading = true;
    try {
      const rows = await getCheckInEvents(request.signal);
      if (version !== eventsVersion || !current(token)) return;
      state.events = rows;
      const selection = rows.find(row => row.idEvento === previousId) || (rows.length === 1 ? rows[0] : null);
      if (selection) await selectEvent(selection.idEvento);
    } catch (err) { if (version === eventsVersion && current(token)) state.error = getErrorMessage(err); }
    finally { if (version === eventsVersion) state.loading = false; }
  }
  async function loadSummary() {
    summaryRequest?.abort(); summaryRequest = new AbortController(); const request = summaryRequest;
    const version = ++summaryVersion, token = session.value?.token, id = state.eventId;
    state.summary = null; state.summaryError = ''; state.summaryLoading = false;
    if (!id || !current(token)) return;
    state.summaryLoading = true;
    try {
      const result = await getCheckInSummary(id, request.signal);
      if (version === summaryVersion && current(token) && id === state.eventId) state.summary = result;
    } catch (err) { if (version === summaryVersion && current(token)) state.summaryError = getErrorMessage(err); }
    finally { if (version === summaryVersion) state.summaryLoading = false; }
  }
  async function selectEvent(id) {
    if (state.busy) return;
    state.eventId = state.events.some(row => row.idEvento === id) ? id : null;
    state.result = null; state.validationError = '';
    await loadSummary();
  }
  function next() { if (!state.busy) { state.result = null; state.validationError = ''; } }
  async function validate(code) {
    if (state.busy || state.loading || state.result || !current(session.value?.token)) return false;
    state.validationError = '';
    if (!state.events.some(row => row.idEvento === state.eventId)) { state.validationError = 'Selecciona un evento.'; return false; }
    const invalid = checkInCodeError(code); if (invalid) { state.validationError = invalid; return false; }
    const token = session.value.token, id = state.eventId;
    state.busy = true;
    try {
      const result = await validateCheckIn(id, code);
      if (current(token) && state.eventId === id) state.result = { ...result, status: result.permitido ? 'allowed' : 'rejected' };
    } catch (err) {
      if (current(token) && state.eventId === id) {
        const denied = [400, 401, 403, 404].includes(err.response?.status);
        state.result = { status: denied ? 'rejected' : 'uncertain', mensaje: denied ? getErrorMessage(err) : 'No pudimos confirmar si se registró el ingreso. Revisa los últimos ingresos antes de iniciar otra validación.' };
      }
    } finally {
      if (current(token) && state.eventId === id) await loadSummary();
      state.busy = false;
      if (!current(token) && !disposed && canOrganize.value) await loadEvents();
    }
    return current(token) && state.result?.status === 'allowed';
  }
  function reset() {
    ++eventsVersion; ++summaryVersion; eventsRequest?.abort(); summaryRequest?.abort();
    state.events = []; state.eventId = null; state.summary = null; state.result = null;
    state.error = ''; state.summaryError = ''; state.validationError = ''; state.loading = false; state.summaryLoading = false;
    return loadEvents();
  }
  function dispose() { disposed = true; ++eventsVersion; ++summaryVersion; eventsRequest?.abort(); summaryRequest?.abort(); }
  return { state, loadEvents, loadSummary, selectEvent, validate, next, reset, dispose };
}
