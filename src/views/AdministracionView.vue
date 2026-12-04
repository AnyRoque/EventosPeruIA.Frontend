<template>
  <q-page class="page-content admin-page">
    <div class="section-heading page-heading"><div><p class="eyebrow">ADMINISTRACIÓN</p><h1>Panel de administración</h1><p class="muted">Gestiona eventos, cuentas, reseñas y categorías de la plataforma.</p></div><q-badge outline color="secondary">Acceso de administrador</q-badge></div>
    <q-tabs :model-value="selectedTab" align="left" active-color="secondary" indicator-color="primary" class="admin-tabs" @update:model-value="changeTab">
      <q-tab name="eventos" icon="event" label="Eventos" no-caps :disable="state.busy || categoriesBusy" />
      <q-tab name="usuarios" icon="group" label="Usuarios" no-caps :disable="state.busy || categoriesBusy" />
      <q-tab name="resenas" icon="rate_review" label="Reseñas" no-caps :disable="state.busy || categoriesBusy" />
      <q-tab name="historial" icon="history" label="Historial" no-caps :disable="state.busy || categoriesBusy" />
      <q-tab name="categorias" icon="category" label="Categorías" no-caps :disable="state.busy || categoriesBusy" />
    </q-tabs>
    <CategoriasAdmin v-if="selectedTab === 'categorias'" @busy="categoriesBusy = $event" />
    <template v-else>
    <q-form v-if="state.kind !== 'historial'" class="admin-filters q-my-lg" @submit="search">
      <q-input v-model="query" outlined clearable :label="section.search" :disable="state.busy"><template #prepend><q-icon name="search" /></template></q-input>
      <q-select v-model="status" outlined label="Estado" :options="statuses" emit-value map-options :disable="state.busy" />
      <q-btn type="submit" color="primary" no-caps label="Buscar" :disable="state.busy || state.loading" />
      <q-btn flat no-caps label="Limpiar" :disable="state.busy" @click="clearFilters" />
    </q-form>
    <q-form v-else class="history-filters q-my-lg" @submit="searchHistory">
      <q-select v-model="historyAction" outlined label="Acción" :options="[{ label: 'Todas las acciones', value: '' }, ...historyActions]" emit-value map-options />
      <q-input v-model="dateFrom" outlined type="date" label="Desde" stack-label min="0001-01-01" max="9999-12-30" />
      <q-input v-model="dateTo" outlined type="date" label="Hasta (inclusive)" stack-label min="0001-01-01" max="9999-12-30" />
      <q-btn type="submit" color="primary" no-caps label="Aplicar filtros" :disable="state.loading || !!historyValidation" />
      <q-btn flat no-caps label="Limpiar" @click="clearFilters" />
      <p v-if="historyValidation" class="text-negative history-validation" role="alert">{{ historyValidation }}</p>
    </q-form>
    <p v-if="state.kind === 'historial'" class="muted">Registro de acciones realizadas por los administradores. Solo consulta.</p>
    <q-banner v-if="state.success" class="demo-banner q-mb-md" rounded role="status">{{ state.success }}</q-banner>
    <q-banner v-if="state.actionError" class="demo-banner q-mb-md" rounded role="alert">{{ state.actionError }}</q-banner>
    <div class="row items-center justify-between q-mb-md"><p class="muted q-mb-none">{{ state.loading || state.error ? '—' : state.total }} {{ state.total === 1 ? section.singular : section.plural }}</p><q-btn flat no-caps icon="refresh" label="Actualizar" :disable="state.busy || state.loading" @click="model.load" /></div>
    <div v-if="state.loading" class="empty-state" role="status"><q-spinner color="primary" size="40px" /><p>Cargando {{ section.plural }}…</p></div>
    <div v-else-if="state.error" class="empty-state" role="alert"><h2>No pudimos cargar la lista</h2><p>{{ state.error }}</p><q-btn no-caps color="primary" label="Reintentar" @click="model.load" /></div>
    <div v-else-if="!state.items.length" class="empty-state"><q-icon name="search_off" size="48px" color="secondary" /><h2>No hay resultados</h2><p class="muted">{{ state.kind === 'historial' ? 'No hay acciones para los filtros seleccionados. Puedes limpiar los filtros.' : 'Prueba con otra búsqueda o estado.' }}</p></div>
    <q-markup-table v-else-if="state.kind === 'historial'" flat bordered class="admin-table">
      <thead><tr><th class="text-left">Fecha y hora</th><th class="text-left">Administrador</th><th class="text-left">Acción</th><th class="text-left">Elemento afectado</th><th class="text-left">Motivo</th></tr></thead>
      <tbody><tr v-for="item in state.items" :key="item.idModeracion">
        <td>{{ historyDate(item.fechaAccion) }}</td>
        <td class="name-cell">{{ item.administrador }}</td>
        <td class="name-cell"><q-badge outline color="secondary">{{ historyActionLabel(item.accion) }}</q-badge></td>
        <td class="name-cell"><strong>{{ item.elementoAfectado }}</strong><small class="muted">{{ item.tipoElemento }}</small></td>
        <td class="review-cell"><p class="review-comment">{{ item.motivo }}</p></td>
      </tr></tbody>
    </q-markup-table>
    <q-markup-table v-else-if="state.kind === 'resenas'" flat bordered class="admin-table reviews-table">
      <thead><tr><th class="text-left">Evento / autor</th><th class="text-left">Reseña</th><th class="text-left">Publicación</th><th class="text-left">Estado</th><th class="text-right">Acciones</th></tr></thead>
      <tbody><tr v-for="item in state.items" :key="item.idResena">
        <td class="name-cell"><strong>{{ item.evento }}</strong><small class="muted">{{ item.usuario }}</small></td>
        <td class="review-cell"><span class="review-rating"><q-icon name="star" color="warning" aria-hidden="true" /> {{ item.calificacion }} / 5</span><p class="review-comment">{{ item.comentario || 'Sin comentario.' }}</p></td>
        <td>{{ formatDate(item.fechaPublicacion) }}</td>
        <td><q-badge outline :color="item.estado === 'Visible' ? 'positive' : 'grey'">{{ item.estado }}</q-badge></td>
        <td class="text-right"><q-btn v-if="actions(item).hide" outline no-caps color="negative" icon="visibility_off" label="Ocultar" :disable="state.busy" @click="openAction(item, 'ocultar')" /><span v-else class="muted">Sin acciones disponibles</span></td>
      </tr></tbody>
    </q-markup-table>
    <q-markup-table v-else flat bordered class="admin-table">
      <thead><tr><th class="text-left">{{ state.kind === 'eventos' ? 'Evento' : 'Usuario' }}</th><th class="text-left">{{ state.kind === 'eventos' ? 'Organizador / categoría' : 'Correo / roles' }}</th><th class="text-left">{{ state.kind === 'eventos' ? 'Fecha de inicio' : 'Registro' }}</th><th class="text-left">Estado</th><th class="text-right">Acciones</th></tr></thead>
      <tbody><tr v-for="item in state.items" :key="item.idEvento || item.idUsuario">
        <td class="name-cell"><strong>{{ item.nombre }}</strong><small v-if="item.idUsuario === session?.idUsuario" class="muted">Tu cuenta</small></td>
        <td><template v-if="state.kind === 'eventos'">{{ item.organizador }}<small class="muted">{{ item.categoria }}</small></template><template v-else>{{ item.correo }}<small class="muted">{{ item.roles.join(' · ') }}</small></template></td>
        <td>{{ formatDate(item.fechaHoraInicio || item.fechaRegistro) }}</td>
        <td><q-badge outline :color="item.estado === 'Suspendido' ? 'negative' : ['Activo','Publicado'].includes(item.estado) ? 'positive' : 'grey'">{{ item.estado }}</q-badge></td>
        <td class="text-right"><q-btn v-if="actions(item).suspend" outline no-caps color="negative" label="Suspender" :disable="state.busy" @click="openAction(item, 'suspender')" /><q-btn v-else-if="actions(item).reactivate" outline no-caps color="positive" label="Reactivar" :disable="state.busy" @click="openAction(item, 'reactivar')" /><span v-else class="muted">{{ item.idUsuario === session?.idUsuario ? 'Cuenta protegida' : 'Sin acciones disponibles' }}</span></td>
      </tr></tbody>
    </q-markup-table>
    <div v-if="state.pages > 1" class="row justify-center q-mt-lg"><q-pagination :model-value="state.page" :max="state.pages" :max-pages="5" direction-links :disable="state.busy || state.loading" @update:model-value="changePage" /></div>

    <q-dialog :model-value="!!target" :persistent="state.busy" @update:model-value="value => !value && (target = null)">
      <q-card v-if="target" class="moderation-dialog">
        <q-card-section><p class="eyebrow">CONFIRMAR MODERACIÓN</p><h2>{{ actionTitle }} {{ section.singular }}</h2><strong>{{ target.nombre || target.evento }}</strong><template v-if="state.kind === 'resenas'"><p class="muted q-mt-sm">{{ target.usuario }} · {{ target.calificacion }} / 5</p><p class="review-comment">{{ target.comentario || 'Sin comentario.' }}</p></template><p class="muted q-mt-md">{{ consequence }}</p></q-card-section>
        <q-card-section><q-input v-model="reason" type="textarea" outlined :label="action === 'reactivar' ? 'Motivo opcional' : 'Motivo obligatorio'" maxlength="500" counter :disable="state.busy" :hint="action === 'reactivar' ? 'Vacío o entre 10 y 500 caracteres.' : 'Entre 10 y 500 caracteres.'" /><p v-if="reason && validation" class="text-negative" role="alert">{{ validation }}</p></q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancelar" :disable="state.busy" @click="target = null" /><q-btn unelevated no-caps :color="action === 'reactivar' ? 'positive' : 'negative'" :label="confirmationLabel" :disable="!!validation" :loading="state.busy" @click="confirm" /></q-card-actions>
      </q-card>
    </q-dialog>
    </template>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { session, canAdminister } from '../state/session.js';
import { createModerationState } from '../state/moderation.js';
import { allowedActions, reasonError, historyActions, historyActionLabel, historyFilterError } from '../api/moderation.js';
import CategoriasAdmin from '../components/CategoriasAdmin.vue';
import { formatDate } from '../state/demo.js';
// Menú «Categorías» (US-02) abre directamente esa pestaña
const route = useRoute();
const selectedTab = ref(route.query.tab === 'categorias' ? 'categorias' : 'eventos'), categoriesBusy = ref(false);
const model = createModerationState(), state = model.state;
const query = ref(''), status = ref(''), target = ref(null), action = ref('suspender'), reason = ref('');
const historyAction = ref(''), dateFrom = ref(''), dateTo = ref('');
const historyValidation = computed(() => historyFilterError({ accion: historyAction.value, desde: dateFrom.value, hasta: dateTo.value }));
const sections = {
  historial: { singular: 'acción', plural: 'acciones', statuses: [] },
  eventos: { singular: 'evento', plural: 'eventos', search: 'Buscar evento u organizador', statuses: ['Borrador','Publicado','Suspendido','Cancelado','Finalizado'] },
  usuarios: { singular: 'usuario', plural: 'usuarios', search: 'Buscar nombre o correo', statuses: ['Activo','Suspendido'] },
  resenas: { singular: 'reseña', plural: 'reseñas', search: 'Buscar evento o comentario', statuses: ['Visible','Oculta'] },
};
const section = computed(() => sections[state.kind]);
const statuses = computed(() => [{ label: 'Todos', value: '' }, ...section.value.statuses.map(value => ({ label: value, value }))]);
const actionTitle = computed(() => ({ suspender: 'Suspender', reactivar: 'Reactivar', ocultar: 'Ocultar' })[action.value]);
const confirmationLabel = computed(() => ({ suspender: 'Confirmar suspensión', reactivar: 'Confirmar reactivación', ocultar: 'Confirmar ocultamiento' })[action.value]);
const validation = computed(() => reasonError(action.value, reason.value));
const consequence = computed(() => state.kind === 'resenas'
  ? 'La reseña dejará de mostrarse en la página del evento. Se notificará al autor con el motivo y se registrará la acción en el historial. No podrás volver a mostrarla desde este panel.'
  : state.kind === 'eventos'
  ? action.value === 'suspender' ? 'El evento dejará de aparecer en el catálogo y no podrá vender entradas. Las entradas vendidas siguen válidas. Se notificará al organizador y compradores.' : 'El evento volverá a publicarse si su fecha aún no ha pasado.'
  : action.value === 'suspender' ? 'Esta cuenta no podrá iniciar sesión. Se enviará una notificación con el motivo.' : 'Esta cuenta volverá a estar activa y podrá iniciar sesión.');
const actions = item => allowedActions(state.kind, item, session.value?.idUsuario);
function historyDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : 'Fecha no disponible';
}
function clearDrafts() { query.value = ''; status.value = ''; historyAction.value = ''; dateFrom.value = ''; dateTo.value = ''; }
function searchHistory() {
  if (state.loading || historyValidation.value) return;
  state.accion = historyAction.value; state.desde = dateFrom.value; state.hasta = dateTo.value; state.page = 1; model.load();
}
function changeTab(kind) { if (state.busy || categoriesBusy.value || selectedTab.value === kind) return; target.value = null; selectedTab.value = kind; if (kind === 'categorias') return; state.kind = kind; clearDrafts(); model.reset(); }
watch(() => route.query.tab, t => changeTab(t === 'categorias' ? 'categorias' : 'eventos'));
function search() { if (state.busy) return; state.buscar = query.value || ''; state.estado = status.value; state.page = 1; model.load(); }
function clearFilters() { clearDrafts(); model.reset(); }
function changePage(page) { state.page = page; model.load(); }
function openAction(item, value) { target.value = { ...item }; action.value = value; reason.value = ''; }
async function confirm() {
  if (!target.value || state.busy || validation.value) return;
  await model.apply(target.value, action.value, reason.value); target.value = null;
}
watch(() => [session.value?.token, canAdminister.value], () => { target.value = null; clearDrafts(); model.reset(); }, { immediate: true });
onBeforeUnmount(model.dispose);
</script>
<style scoped>
.admin-tabs { border-bottom: 1px solid var(--border); }
.admin-filters { display: grid; grid-template-columns: minmax(200px,1fr) 220px auto auto; gap: 14px; align-items: center; }
.history-filters { display: grid; grid-template-columns: minmax(220px,1fr) 190px 190px auto auto; gap: 14px; align-items: start; }
.history-validation { grid-column: 1 / -1; margin: 0; }
@media(max-width: 1100px) { .history-filters { grid-template-columns: 1fr 1fr; } .history-filters > :first-child { grid-column: 1 / -1; } }
@media(max-width: 480px) { .history-filters { grid-template-columns: 1fr; } }
.admin-table { background: #101626; border-color: var(--border); border-radius: 16px; }
.admin-table th { color: #a6b5c9; padding-block: 20px; }.admin-table td { padding-block: 20px; }
.admin-table small { display: block; margin-top: 5px; }.name-cell { white-space: normal; min-width: 200px; max-width: 300px; }
.review-cell { min-width: 260px; max-width: 440px; white-space: normal; }
.review-rating { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
.review-comment { white-space: pre-wrap; overflow-wrap: anywhere; margin: 8px 0 0; line-height: 1.6; }
.moderation-dialog { width: 560px; max-width: 94vw; background: #101626; border: 1px solid var(--border); border-radius: 20px; padding: 10px; }
.moderation-dialog h2 { font-size: 27px; }.moderation-dialog strong { overflow-wrap: anywhere; }
@media(max-width: 760px) { .admin-filters { grid-template-columns: 1fr 1fr; } .admin-filters > :first-child { grid-column: 1 / -1; } }
</style>
