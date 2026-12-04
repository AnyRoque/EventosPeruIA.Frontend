import { ref, watch } from 'vue';
import { session, sessionVerified } from './session.js';
import { getUnreadCount } from '../api/notifications.js';
import { getErrorMessage } from '../api/axios.js';

// null significa desconocido: nunca mostrar un cero ficticio si falla la consulta.
export const unreadCount = ref(null);
export const counterError = ref('');
let request, generation = 0;
export function resetNotificationCounter() {
  generation++;
  request?.abort();
  unreadCount.value = null;
  counterError.value = '';
}
watch(() => session.value?.token, resetNotificationCounter, { flush: 'sync' });

export async function refreshNotificationCount() {
  request?.abort();
  if (!session.value || !sessionVerified.value) { resetNotificationCounter(); return; }
  const current = request = new AbortController();
  const version = ++generation;
  const token = session.value.token;
  try {
    const count = await getUnreadCount(current.signal);
    if (current.signal.aborted || version !== generation || token !== session.value?.token) return;
    unreadCount.value = count;
    counterError.value = '';
  } catch (err) {
    if (current.signal.aborted || version !== generation || token !== session.value?.token) return;
    unreadCount.value = null;
    counterError.value = getErrorMessage(err);
  }
}

export function startNotificationPolling() {
  const stopWatch = watch(() => sessionVerified.value ? session.value?.token : null,
    () => { resetNotificationCounter(); refreshNotificationCount(); }, { immediate: true });
  const updateVisible = () => {
    if (document.visibilityState === 'visible' && sessionVerified.value) refreshNotificationCount();
  };
  const timer = setInterval(updateVisible, 30000);
  document.addEventListener('visibilitychange', updateVisible);
  return () => { stopWatch(); clearInterval(timer); document.removeEventListener('visibilitychange', updateVisible); resetNotificationCounter(); };
}
