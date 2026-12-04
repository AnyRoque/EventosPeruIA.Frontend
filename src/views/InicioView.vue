<template>
  <q-page class="figma-home">
    <section class="hero">
      <div class="hero-inner">
        <span class="hero-tag"><q-icon name="auto_awesome" /> Plataforma de Eventos con IA · Perú</span>
        <h1>Descubre los mejores<br /><span class="gradient-text">eventos del Perú</span></h1>
        <p>Conciertos, talleres, ferias y charlas para ti.<br />Encuentra tu próximo plan y vive experiencias únicas.</p>
        <div class="hero-actions">
          <q-btn unelevated no-caps color="primary" icon="search" label="Explorar eventos" to="/explorar" />
          <q-btn outline no-caps icon="festival" label="Organizar un evento" to="/mis-eventos" />
          <q-btn flat no-caps color="secondary" icon="auto_awesome" label="Ver recomendados" to="/recomendados" />
        </div>
      </div>
    </section>
    <div class="figma-stats" aria-label="Resumen del catálogo" aria-live="polite">
      <div v-for="stat in stats" :key="stat.label"><strong>{{ stat.value }}</strong><span>{{ stat.label }}</span></div>
    </div>
    <section class="page-content home-sections">
      <div class="section-heading">
        <div><h2>Eventos destacados</h2><p class="muted">Las fechas más cercanas de nuestro catálogo de eventos publicados.</p></div>
        <q-btn flat no-caps color="primary" label="Ver todos →" to="/explorar" />
      </div>
      <div v-if="loading" class="empty-state" role="status"><q-spinner color="primary" size="42px" /><p>Cargando eventos…</p></div>
      <div v-else-if="error" class="empty-state" role="alert">
        <q-icon name="cloud_off" color="secondary" size="48px" />
        <h3>No pudimos cargar los eventos</h3><p class="muted">{{ error }}</p>
        <q-btn no-caps color="primary" label="Reintentar eventos" @click="loadEvents" />
      </div>
      <div v-else-if="feed.featured.length" class="event-grid">
        <EventCard v-for="event in feed.featured" :key="event.id" :event="event" @open="openEvent" />
      </div>
      <div v-else class="empty-state"><q-icon name="event" color="secondary" size="48px" /><h3>Aún no hay eventos disponibles</h3><p class="muted">Vuelve pronto para descubrir nuevas experiencias.</p></div>
      <section class="home-categories">
        <h2>Explorar por categoría</h2>
        <p v-if="categoriesLoading" class="muted" role="status">Cargando categorías…</p>
        <q-banner v-else-if="categoryError" rounded class="demo-banner" role="alert">
          {{ categoryError }}
          <template #action><q-btn flat no-caps label="Reintentar categorías" @click="loadCategories" /></template>
        </q-banner>
        <div v-else-if="categories.length" class="category-tiles">
          <q-btn v-for="item in categories" :key="item.idCategoria" outline no-caps :to="{ path: '/explorar', query: { categoria: item.nombre } }">
            <span><q-icon :name="categoryIcon(item.nombre)" size="30px" /><strong>{{ item.nombre }}</strong></span>
          </q-btn>
        </div>
        <p v-else class="muted">Aún no hay categorías disponibles.</p>
      </section>
      <section v-if="!loading && !error" class="upcoming-section">
        <div class="section-heading"><h2>Próximos eventos</h2><q-btn flat no-caps color="primary" label="Ver todos →" to="/explorar" /></div>
        <div v-if="feed.upcoming.length" class="event-grid">
          <EventCard v-for="event in feed.upcoming" :key="event.id" :event="event" @open="openEvent" />
        </div>
        <p v-else class="muted">No hay nuevos eventos por comenzar. Vuelve pronto.</p>
      </section>
    </section>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import { useRouter } from "vue-router";
import { getCategories } from "../api/events.js";
import { getHomeEvents } from "../api/home.js";
import { getErrorMessage } from "../api/axios.js";
import EventCard from "../components/EventCard.vue";

const router = useRouter();
const feed = ref({ total: 0, featured: [], upcoming: [] });
const categories = ref([]);
const loading = ref(true), categoriesLoading = ref(true);
const error = ref(""), categoryError = ref("");
let eventsController, categoriesController;
const stats = computed(() => [
  { value: loading.value || error.value ? '—' : feed.value.total, label: "Eventos publicados" },
  { value: categoriesLoading.value || categoryError.value ? '—' : categories.value.length, label: "Categorías activas" },
  { value: loading.value || error.value ? '—' : feed.value.featured.length, label: "Eventos en portada" },
  { value: "Perú", label: "Experiencias que conectan" },
]);
const categoryIcon = name => ({ Concierto: "music_note", Taller: "palette", Feria: "storefront", Charla: "forum" })[name] || "festival";
function openEvent(event) { router.push({ path: '/explorar', query: { evento: String(event.id) } }); }
async function loadEvents() {
  eventsController?.abort();
  const current = eventsController = new AbortController();
  loading.value = true; error.value = "";
  try {
    const result = await getHomeEvents(current.signal);
    if (!current.signal.aborted) feed.value = result;
  } catch (err) {
    if (!current.signal.aborted) error.value = getErrorMessage(err);
  } finally { if (!current.signal.aborted) loading.value = false; }
}
async function loadCategories() {
  categoriesController?.abort();
  const current = categoriesController = new AbortController();
  categoriesLoading.value = true; categoryError.value = "";
  try {
    const result = await getCategories(current.signal);
    if (!current.signal.aborted) categories.value = result;
  } catch (err) {
    if (!current.signal.aborted) categoryError.value = getErrorMessage(err);
  } finally { if (!current.signal.aborted) categoriesLoading.value = false; }
}
onBeforeUnmount(() => { eventsController?.abort(); categoriesController?.abort(); });
loadEvents();
loadCategories();
</script>
