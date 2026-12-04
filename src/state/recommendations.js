import { reactive } from 'vue';
import { session } from './session.js';
import { getErrorMessage } from '../api/axios.js';
import { getRecommendations, getInterestOptions, getMyInterests, saveMyInterests, validateInterests } from '../api/recommendations.js';

// Instancia por pantalla; las respuestas de otra sesión nunca actualizan sus datos.
export function createRecommendationsState() {
  const state = reactive({ result: null, interests: [], options: [], loading: false, interestsLoading: false,
    error: '', interestsError: '', saving: false, saveError: '', saved: false });
  let generation = 0, controller, disposed = false;
  const valid = (version, token) => !disposed && generation === version && token === session.value?.token;
  async function refreshRecommendations(version = generation, token = session.value?.token) {
    state.loading = true; state.error = ''; state.result = null;
    try { const data = await getRecommendations(controller?.signal); if (valid(version, token)) state.result = data; }
    catch (err) { if (valid(version, token)) state.error = getErrorMessage(err); }
    finally { if (valid(version, token)) state.loading = false; }
  }
  async function load() {
    controller?.abort(); controller = new AbortController();
    const version = ++generation, token = session.value?.token;
    Object.assign(state, { result: null, interests: [], options: [], error: '', interestsError: '', saveError: '', saved: false, saving: false, loading: false, interestsLoading: false });
    if (!token) return;
    state.interestsLoading = true;
    await Promise.all([
      refreshRecommendations(version, token),
      (async () => {
        try {
          const [options, selected] = await Promise.all([getInterestOptions(controller.signal), getMyInterests(controller.signal)]);
          if (valid(version, token)) { state.options = options; state.interests = selected; }
        } catch (err) { if (valid(version, token)) state.interestsError = getErrorMessage(err); }
        finally { if (valid(version, token)) state.interestsLoading = false; }
      })(),
    ]);
  }
  async function save(ids) {
    if (state.saving) return false;
    state.saveError = validateInterests(ids); state.saved = false;
    if (state.saveError) return false;
    if (ids.some(id => !state.options.some(option => option.idInteres === id))) {
      state.saveError = 'Uno de los intereses ya no está disponible. Actualiza la página.'; return false;
    }
    const version = generation, token = session.value?.token;
    if (!token) return false;
    state.saving = true;
    try {
      const saved = await saveMyInterests(ids);
      if (!valid(version, token)) return false;
      state.interests = saved; state.saved = true;
      await refreshRecommendations(version, token);
      return valid(version, token);
    } catch (err) { if (valid(version, token)) state.saveError = getErrorMessage(err); return false; }
    finally { if (valid(version, token)) state.saving = false; }
  }
  function dispose() { disposed = true; ++generation; controller?.abort(); }
  return { state, load, save, dispose };
}
