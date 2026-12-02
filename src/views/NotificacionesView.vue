<template>
  <q-page class="page-content notifications-page">
    <div class="section-heading">
      <div>
        <p class="eyebrow">MANTENTE AL DÍA</p><h1>Notificaciones</h1>
        <q-badge v-if="unreadCount !== null" class="unread-badge" aria-live="polite">{{ unreadCount }} sin leer</q-badge>
      </div>
      <q-btn outline no-caps icon="done_all" label="Marcar todas como leídas"
        :disable="loading || busy !== null || !(unreadCount > 0)" :loading="busy === 'all'" @click="markAll" />
    </div>
    <div class="row items-center justify-between q-mb-lg">
      <q-toggle v-model="onlyUnread" label="Solo pendientes" :disable="busy !== null" @update:model-value="changeFilter" />
      <q-btn flat no-caps icon="refresh" label="Actualizar" :disable="busy !== null || loading" @click="refresh" />
    </div>
    <q-banner v-if="counterError" rounded class="demo-banner q-mb-md" role="alert">
      No pudimos actualizar el contador. {{ counterError }}
      <template #action><q-btn flat no-caps label="Reintentar contador" @click="refreshNotificationCount" /></template>
    </q-banner>
    <q-banner v-if="actionError" rounded class="demo-banner q-mb-md" role="alert">{{ actionError }}</q-banner>
    <div v-if="loading" class="empty-state" role="status"><q-spinner color="primary" size="42px" /><p>Cargando notificaciones…</p></div>
    <div v-else-if="error" class="empty-state" role="alert">
      <h2>No pudimos cargar tus notificaciones</h2><p class="muted">{{ error }}</p>
      <q-btn no-caps color="primary" label="Reintentar" @click="refresh" />
    </div>
    <div v-else-if="!items.length" class="empty-state">
      <q-icon name="task_alt" color="secondary" size="48px" />
      <h2>{{ onlyUnread ? 'Estás al día' : 'Todavía no tienes notificaciones' }}</h2>
      <p class="muted">{{ onlyUnread ? 'No tienes notificaciones pendientes.' : 'Aquí aparecerán los avisos de tus eventos y entradas.' }}</p>
    </div>
    <template v-else>
      <p class="muted">{{ total }} {{ onlyUnread ? 'notificaciones pendientes' : 'notificaciones' }} · Página {{ page }} de {{ totalPages }}</p>
      <section v-for="group in groups" :key="group.label" class="notification-group">
        <h2>{{ group.label }} <span class="muted">· {{ group.items.length }} en esta página</span></h2>
        <article v-for="item in group.items" :key="item.idNotificacion" class="notification-card"
          :class="{ cyan: ['Cambio', 'Compra'].includes(item.tipo), read: item.leida }">
          <div class="notification-icon"><q-icon :name="icon(item.tipo)" size="27px" /></div>
          <div class="notification-content">
            <div class="notification-title"><h3>{{ item.titulo }}</h3><q-badge outline :color="item.leida ? 'primary' : 'warning'">{{ item.leida ? 'Leída' : 'Pendiente' }}</q-badge></div>
            <p>{{ item.mensaje }}</p>
            <div class="notification-actions">
              <time :datetime="item.fechaCreacion">{{ formatDate(item.fechaCreacion) }} · {{ item.fechaCreacion.slice(11,16) }}</time>
              <q-btn v-if="item.idEvento" flat dense no-caps color="secondary" label="Ver evento →" :disable="busy !== null" @click="openEvent(item)" />
            </div>
          </div>
          <q-btn v-if="!item.leida" flat round dense icon="done" :disable="busy !== null" :loading="busy === item.idNotificacion"
            :aria-label="'Marcar como leída: ' + item.titulo" @click="markOne(item)"><q-tooltip>Marcar como leída</q-tooltip></q-btn>
        </article>
      </section>
      <div v-if="totalPages > 1" class="row justify-center q-mt-lg"><q-pagination :model-value="page" :max="totalPages" :max-pages="5" direction-links :disable="busy !== null" @update:model-value="changePage" /></div>
    </template>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { getNotifications, markNotificationRead, markAllNotificationsRead } from '../api/notifications.js';
import { unreadCount, counterError, refreshNotificationCount } from '../state/notifications.js';
import { session } from '../state/session.js';
import { getErrorMessage } from '../api/axios.js';
import { formatDate } from '../state/demo.js';
const router = useRouter(), $q = useQuasar();
const items = ref([]), total = ref(0), page = ref(1), totalPages = ref(0), onlyUnread = ref(false);
const loading = ref(true), error = ref(''), actionError = ref(''), busy = ref(null);
let controller, disposed = false;
const groups = computed(() => [
  { label: 'Pendientes', items: items.value.filter(n => !n.leida) },
  { label: 'Leídas', items: items.value.filter(n => n.leida) },
].filter(group => group.items.length));
const icon = type => ({ Compra:'confirmation_number', Recordatorio:'notifications_active', Cambio:'campaign', Cancelacion:'event_busy', Agotado:'sell', Suspension:'block' })[type] || 'notifications';
async function load() {
  controller?.abort();
  if (!session.value || disposed) return;
  const current = controller = new AbortController(), token = session.value.token;
  loading.value = true; error.value = '';
  try {
    let result = await getNotifications({ pagina: page.value, soloNoLeidas: onlyUnread.value }, current.signal);
    if (current.signal.aborted || token !== session.value?.token) return;
    // Tras leer los últimos pendientes de una página, regresar a una página existente.
    const last = Math.max(1, result.totalPaginas);
    if (page.value > last) {
      page.value = last;
      result = await getNotifications({ pagina: last, soloNoLeidas: onlyUnread.value }, current.signal);
    }
    if (current.signal.aborted || token !== session.value?.token) return;
    items.value = result.items; total.value = result.total; totalPages.value = result.totalPaginas;
  } catch (err) { if (!current.signal.aborted && token === session.value?.token) error.value = getErrorMessage(err); }
  finally { if (!current.signal.aborted) loading.value = false; }
}
function changeFilter() { page.value = 1; load(); }
function changePage(value) { page.value = value; load(); }
function refresh() { load(); refreshNotificationCount(); }
async function markOne(item, navigate = false) {
  if (busy.value !== null) return;
  const token = session.value?.token;
  busy.value = item.idNotificacion; actionError.value = '';
  try {
    if (!item.leida) await markNotificationRead(item.idNotificacion);
    if (disposed || token !== session.value?.token) return;
    item.leida = true;
    await refreshNotificationCount();
    if (disposed || token !== session.value?.token) return;
    if (navigate) await router.push({path:'/explorar',query:{evento:String(item.idEvento)}});
    else await load();
  } catch (err) { if (!disposed && token === session.value?.token) actionError.value = getErrorMessage(err); }
  finally { busy.value = null; }
}
function openEvent(item) { if (item.idEvento) markOne(item, true); }
async function markAll() {
  if (busy.value !== null) return;
  const token = session.value?.token;
  busy.value = 'all'; actionError.value = '';
  try {
    const result = await markAllNotificationsRead();
    if (disposed || token !== session.value?.token) return;
    $q.notify({type:'positive',message:result.mensaje || 'Notificaciones marcadas como leídas.'});
    await Promise.all([load(), refreshNotificationCount()]);
  } catch (err) { if (!disposed && token === session.value?.token) actionError.value = getErrorMessage(err); }
  finally { busy.value = null; }
}
watch(() => session.value?.token, () => {
  controller?.abort(); items.value = []; page.value = 1; total.value = 0; totalPages.value = 0; actionError.value = '';
  refresh();
}, { immediate: true });
onBeforeUnmount(() => { disposed = true; controller?.abort(); });
</script>
<style scoped>
.notification-content { min-width: 0; overflow-wrap: anywhere; }
.notification-actions { flex-wrap: wrap; align-items: center; }
</style>
