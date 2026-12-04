<template>
  <q-page class="page-content">
    <div class="page-heading">
      <p class="eyebrow">ENCUENTRA TU PRÓXIMA EXPERIENCIA</p>
      <h1>Explorar eventos</h1>
      <p class="muted">Hay un plan para cada pasión. Descubre el tuyo.</p>
    </div>
    <q-form class="catalog-filters" @submit="applyFilters">
      <div class="search-bar">
        <q-input v-model="filters.palabra" outlined clearable label="Buscar eventos"
          placeholder="Nombre o descripción" class="search-input" maxlength="100"
          :rules="[value => !value?.trim() || value.trim().length >= 3 || 'Escribe al menos 3 caracteres.']" hide-bottom-space>
          <template #prepend><q-icon name="search" /></template>
        </q-input>
        <q-select v-model="filters.departamento" outlined clearable :options="departments" label="Departamento" />
      </div>
      <div class="catalog-extra-filters">
        <q-input v-model="filters.distrito" outlined clearable label="Distrito" maxlength="100" />
        <q-input v-model="filters.desde" outlined type="date" label="Desde" stack-label />
        <q-input v-model="filters.hasta" outlined type="date" label="Hasta" stack-label
          :rules="[value => !value || !filters.desde || value >= filters.desde || 'La fecha final debe ser igual o posterior.']" hide-bottom-space />
        <q-btn type="submit" no-caps unelevated color="primary" icon="search" label="Buscar" />
        <q-btn no-caps flat label="Limpiar filtros" @click="reset" />
      </div>
      <div class="filter-chips q-mt-lg">
        <q-btn no-caps :outline="filters.idCategoria !== null" :unelevated="filters.idCategoria === null"
          :color="filters.idCategoria === null ? 'primary' : undefined" label="Todos"
          :aria-pressed="filters.idCategoria === null" @click="chooseCategory(null)" />
        <q-btn v-for="category in categories" :key="category.idCategoria" no-caps
          :outline="filters.idCategoria !== category.idCategoria" :unelevated="filters.idCategoria === category.idCategoria"
          :color="filters.idCategoria === category.idCategoria ? 'primary' : undefined"
          :label="category.nombre" :aria-pressed="filters.idCategoria === category.idCategoria"
          @click="chooseCategory(category.idCategoria)" />
      </div>
    </q-form>
    <q-banner v-if="categoryError" rounded class="demo-banner q-mb-md" role="alert">
      {{ categoryError }}
      <template #action><q-btn flat no-caps label="Reintentar categorías" @click="loadCategories" /></template>
    </q-banner>
    <div v-if="loading" class="empty-state" role="status" aria-live="polite">
      <q-spinner color="primary" size="42px" /><p>Buscando eventos…</p>
    </div>
    <div v-else-if="error" class="empty-state" role="alert">
      <q-icon name="cloud_off" size="48px" color="secondary" />
      <h2>No pudimos cargar los eventos</h2><p class="muted">{{ error }}</p>
      <q-btn color="primary" no-caps label="Reintentar" @click="loadEvents" />
    </div>
    <template v-else>
      <div class="results-heading" aria-live="polite">
        <span>{{ total }} {{ total === 1 ? 'evento encontrado' : 'eventos encontrados' }}</span>
        <q-badge outline color="secondary">Eventos publicados</q-badge>
      </div>
      <div v-if="events.length" class="event-grid">
        <EventCard v-for="event in events" :key="event.id" :event="event" @open="openEvent" />
      </div>
      <div v-else class="empty-state">
        <q-icon name="search_off" size="56px" color="secondary" />
        <h2>No se encontraron eventos con los filtros seleccionados</h2>
        <p class="muted">Prueba con otro nombre, categoría, lugar o fecha.</p>
        <q-btn no-caps color="primary" label="Limpiar filtros" @click="reset" />
      </div>
      <div v-if="totalPages > 1" class="row justify-center q-mt-xl">
        <q-pagination :model-value="page" :max="totalPages" :max-pages="5" direction-links
          color="primary" @update:model-value="changePage" />
      </div>
    </template>
    <EventDetails :event-id="route.query.evento" @close="closeEvent" />
  </q-page>
</template>
<script setup>
import { onBeforeUnmount, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getCategories, searchEvents } from "../api/events.js";
import { getErrorMessage } from "../api/axios.js";
import { departments } from "../utils/registration.js";
import EventCard from "../components/EventCard.vue";
import EventDetails from "../components/EventDetails.vue";

const route = useRoute();
const router = useRouter();
const emptyFilters = () => ({ palabra: "", departamento: null, distrito: "", desde: "", hasta: "", idCategoria: null });
const filters = reactive(emptyFilters());
const categories = ref([]), events = ref([]);
const loading = ref(true), error = ref(""), categoryError = ref("");
const page = ref(1), total = ref(0), totalPages = ref(0);
let activeFilters = {}, searchController, categoryController;

async function loadEvents() {
  searchController?.abort();
  const controller = searchController = new AbortController();
  loading.value = true;
  error.value = "";
  try {
    const result = await searchEvents({ ...activeFilters, pagina: page.value }, controller.signal);
    if (controller.signal.aborted) return;
    events.value = result.items;
    total.value = result.total;
    totalPages.value = result.totalPaginas;
  } catch (err) {
    if (!controller.signal.aborted) error.value = getErrorMessage(err);
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
}
function applyFilters() {
  const palabra = filters.palabra?.trim() || "";
  if ((palabra && palabra.length < 3) || (filters.desde && filters.hasta && filters.hasta < filters.desde)) return;
  activeFilters = { ...filters, palabra, distrito: filters.distrito?.trim() || "" };
  page.value = 1;
  loadEvents();
}
function chooseCategory(id) { filters.idCategoria = id; applyFilters(); }
function reset() { Object.assign(filters, emptyFilters()); applyFilters(); }
function changePage(value) { page.value = value; loadEvents(); }
function openEvent(event) { router.push({ query: { ...route.query, evento: String(event.id) } }); }
function closeEvent() {
  const { evento, ...query } = route.query;
  router.replace({ query });
}
function categoryFromRoute() {
  const category = categories.value.find(item => item.nombre === route.query.categoria);
  filters.idCategoria = category?.idCategoria ?? null;
}
async function loadCategories() {
  categoryController?.abort();
  const controller = categoryController = new AbortController();
  categoryError.value = "";
  try {
    categories.value = await getCategories(controller.signal);
    if (controller.signal.aborted) return;
    if (route.query.categoria) { categoryFromRoute(); applyFilters(); }
  } catch (err) {
    if (!controller.signal.aborted) categoryError.value = getErrorMessage(err);
  }
}
watch(() => route.query.categoria, () => { categoryFromRoute(); applyFilters(); });
onBeforeUnmount(() => { searchController?.abort(); categoryController?.abort(); });
loadCategories();
loadEvents();
</script>
<style scoped>
.catalog-extra-filters { display: grid; grid-template-columns: 1.2fr 1fr 1fr auto auto; gap: 14px; align-items: start; }
.catalog-extra-filters > .q-btn { min-height: 56px; }
@media (max-width: 900px) { .catalog-extra-filters { grid-template-columns: 1fr 1fr; } }
@media (max-width: 500px) { .catalog-extra-filters { grid-template-columns: 1fr; } }
</style>
