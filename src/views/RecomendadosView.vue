<template>
  <q-page class="page-content recommendations-page">
    <div class="section-heading page-heading">
      <div><p class="eyebrow">DESCUBRE TU PRÓXIMO PLAN</p><h1>{{ state.result?.titulo || 'Recomendados para ti' }}</h1><p class="muted">{{ state.result?.esPopular ? 'Eventos populares y próximos en tu departamento.' : 'Eventos seleccionados según tus intereses y actividad.' }}</p></div>
      <q-btn outline no-caps icon="edit" label="Editar mis intereses" :disable="state.interestsLoading || !!state.interestsError || !state.options.length" @click="openEditor" />
    </div>
    <div class="interest-summary q-mb-lg">
      <span class="muted">Tus intereses:</span>
      <span v-if="state.interestsLoading" role="status" class="muted">Cargando…</span>
      <template v-else-if="!state.interestsError">
        <q-chip v-for="interest in state.interests" :key="interest.idInteres" outline color="primary" text-color="white">{{ interest.nombre }}</q-chip>
        <span v-if="!state.interests.length" class="muted">Aún no seleccionaste intereses.</span>
      </template>
      <q-btn flat round icon="refresh" aria-label="Actualizar recomendaciones e intereses" :disable="state.loading || state.interestsLoading || state.saving" @click="model.load" />
    </div>
    <q-banner v-if="state.interestsError" class="demo-banner q-mb-lg" rounded role="alert">No pudimos cargar tus intereses: {{ state.interestsError }}<template #action><q-btn flat no-caps label="Reintentar" @click="model.load" /></template></q-banner>
    <q-banner v-if="state.saved" class="demo-banner q-mb-lg" rounded role="status">Tus intereses se guardaron correctamente.</q-banner>
    <q-banner v-if="state.result?.esPopular" class="demo-banner q-mb-lg" rounded>Estos eventos son populares cerca de ti. Selecciona tus intereses para personalizar las sugerencias.</q-banner>
    <div v-if="state.loading" class="empty-state" role="status"><q-spinner color="primary" size="42px" /><p>Buscando eventos para ti…</p></div>
    <div v-else-if="state.error" class="empty-state" role="alert"><q-icon name="cloud_off" size="48px" color="secondary" /><h2>No pudimos cargar las recomendaciones</h2><p class="muted">{{ state.error }}</p><q-btn color="primary" no-caps label="Reintentar" @click="model.load" /></div>
    <div v-else-if="state.result?.eventos.length" class="event-grid">
      <EventCard v-for="event in state.result.eventos" :key="event.id" :event="event" @open="openEvent">
        <template #recommendation><div v-if="event.motivo" class="recommendation-reason"><strong><q-icon name="auto_awesome" /> {{ state.result.esPopular ? 'Por qué aparece aquí' : 'Por qué te lo recomendamos' }}</strong><p>{{ event.motivo }}</p></div></template>
      </EventCard>
    </div>
    <div v-else class="empty-state"><q-icon name="explore" size="54px" color="secondary" /><h2>Por ahora no hay eventos para recomendarte</h2><p class="muted">Puedes editar tus intereses o explorar el catálogo completo.</p><q-btn color="primary" no-caps label="Explorar eventos" to="/explorar" /></div>

    <q-dialog v-model="editing" :persistent="state.saving">
      <q-card class="interests-dialog">
        <q-card-section class="row items-center justify-between"><h2>Mis intereses</h2><q-btn flat round icon="close" aria-label="Cerrar intereses" :disable="state.saving" @click="editing = false" /></q-card-section>
        <q-card-section>
          <p class="muted">Selecciona entre 1 y 5 temas que te gustaría descubrir.</p>
          <p v-if="unavailable" class="muted">Algunos intereses anteriores ya no están disponibles. Puedes reemplazarlos antes de guardar.</p>
          <div class="interest-options"><q-checkbox v-for="option in state.options" :key="option.idInteres" v-model="selected" :val="option.idInteres" :label="option.nombre" :disable="state.saving || (selected.length >= 5 && !selected.includes(option.idInteres))" /></div>
          <p class="muted q-mt-md" aria-live="polite">{{ selected.length }} de 5 seleccionados</p>
          <q-banner v-if="state.saveError" rounded class="demo-banner" role="alert">{{ state.saveError }}</q-banner>
        </q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancelar" :disable="state.saving" @click="editing = false" /><q-btn color="primary" unelevated no-caps label="Guardar intereses" :disable="selected.length < 1 || selected.length > 5" :loading="state.saving" @click="save" /></q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { session } from '../state/session.js';
import { createRecommendationsState } from '../state/recommendations.js';
import EventCard from '../components/EventCard.vue';
const router = useRouter(), model = createRecommendationsState(), state = model.state;
const editing = ref(false), selected = ref([]);
const unavailable = computed(() => state.interests.some(i => !state.options.some(o => o.idInteres === i.idInteres)));
function openEditor() {
  selected.value = state.interests.filter(i => state.options.some(o => o.idInteres === i.idInteres)).map(i => i.idInteres);
  state.saveError = ''; editing.value = true;
}
async function save() { if (await model.save([...selected.value])) editing.value = false; }
function openEvent(event) { router.push({ path: '/explorar', query: { evento: String(event.id) } }); }
watch(() => session.value?.token, () => { editing.value = false; selected.value = []; model.load(); }, { immediate: true });
onBeforeUnmount(model.dispose);
</script>
<style scoped>
.interest-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.interest-summary .q-chip { background: #211533 !important; color: #b59bff !important; }
.recommendation-reason { border: 1px solid #164253; border-radius: 12px; background: #0b202f; padding: 14px; margin-top: 20px; }
.recommendation-reason strong { color: #58d8ed; font-size: 14px; }
.recommendation-reason p { color: #a6b5c9; font-size: 14px; margin: 8px 0 0; line-height: 1.5; }
.interests-dialog { width: 560px; max-width: 94vw; background: #101626; border: 1px solid var(--border); border-radius: 20px; padding: 10px; }
.interests-dialog h2 { font-size: 26px; margin: 0; }
.interest-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media(max-width: 400px) { .interest-options { grid-template-columns: 1fr; } }
</style>
