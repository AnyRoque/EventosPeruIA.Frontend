<template>
  <q-dialog :model-value="isOpen" @update:model-value="value => !value && $emit('close')">
    <q-card class="detail-dialog">
      <q-card-section class="row items-center justify-between">
        <q-badge outline color="secondary">{{ displayed?.categoria || 'Detalle del evento' }}</q-badge>
        <q-btn flat round icon="close" aria-label="Cerrar detalles" @click="$emit('close')" />
      </q-card-section>
      <q-card-section v-if="loading" class="text-center" role="status">
        <q-spinner color="primary" size="42px" /><p>Cargando evento…</p>
      </q-card-section>
      <q-card-section v-else-if="error" role="alert">
        <h2>No pudimos mostrar el evento</h2><p class="muted">{{ error }}</p>
        <q-btn color="primary" no-caps label="Reintentar" @click="loadDetail" />
      </q-card-section>
      <q-card-section v-else-if="displayed">
        <img v-if="displayed.imagen && !imageFailed" :src="displayed.imagen" alt="" class="detail-image" @error="imageFailed = true" />
        <p class="eyebrow">{{ displayed.ciudad }} · EXPERIENCIAS QUE CONECTAN</p>
        <h2>{{ displayed.titulo }}</h2>
        <p class="muted detail-description">{{ displayed.descripcion }}</p>
        <p v-if="displayed.organizador" class="event-meta"><q-icon name="person" /> Organiza: {{ displayed.organizador }}</p>
        <p class="event-meta"><q-icon name="event" /> {{ formatDate(displayed.fecha) }} · {{ displayed.fecha.slice(11, 16) }}</p>
        <p v-if="displayed.fechaHoraFin" class="event-meta"><q-icon name="schedule" /> Fin: {{ formatDate(displayed.fechaHoraFin) }} · {{ displayed.fechaHoraFin.slice(11, 16) }}</p>
        <p class="event-meta"><q-icon name="place" /> {{ displayed.lugar }}<template v-if="isRemote"> · {{ displayed.distrito }}, {{ displayed.ciudad }}</template></p>
        <div class="detail-price">
          <strong>{{ formatPrice(displayed.precio) }}</strong>
          <span class="muted">{{ displayed.cupos > 0 ? displayed.cupos + ' cupos disponibles' : 'Sin cupos disponibles' }}</span>
        </div>
        <template v-if="isRemote">
          <q-banner v-if="displayed.estadoCompra !== 'Disponible'" rounded class="demo-banner q-mb-md">{{ displayed.mensajeCompra }}</q-banner>
          <p v-if="displayed.misEntradas > 0">Ya tienes {{ displayed.misEntradas }} entrada(s) para este evento.</p>
          <q-btn v-if="displayed.puedeComprar" color="primary" unelevated no-caps icon="confirmation_number" :label="session ? 'Comprar entradas' : 'Iniciar sesión para comprar'" :to="'/compra/' + displayed.id" />
          <q-btn v-if="displayed.misEntradas > 0" flat no-caps color="secondary" label="Ver mis entradas" to="/mis-entradas" />
          <q-btn class="q-mt-md" flat no-caps color="secondary" icon="refresh" label="Actualizar detalle y cupos" @click="loadDetail(true)" />
          <section v-if="displayed.totalResenas > 0" class="q-mt-lg">
            <h3>Opiniones · {{ displayed.promedioCalificacion }}/5</h3>
            <p class="muted">{{ displayed.totalResenas }} reseña(s)</p>
            <article v-for="(review, index) in displayed.resenas" :key="index" class="review-item">
              <strong>{{ review.usuario }} · {{ review.calificacion }}/5</strong>
              <p>{{ review.comentario }}</p><small class="muted">{{ formatDate(review.fechaPublicacion) }}</small>
            </article>
          </section>
        </template>
        <q-banner v-else rounded class="demo-banner">Evento de ejemplo. La compra de entradas no está habilitada todavía.</q-banner>
      </q-card-section>
      <q-card-actions align="right"><q-btn no-caps flat label="Seguir explorando" color="secondary" @click="$emit('close')" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { formatDate, formatPrice } from "../state/demo.js";
import { getEventDetail, getEventAvailability } from "../api/events.js";
import { getErrorMessage } from "../api/axios.js";
import { session } from "../state/session.js";
const props = defineProps({ event: Object, eventId: [String, Number, Array] });
defineEmits(["close"]);
const isRemote = computed(() => props.eventId !== undefined && props.eventId !== null);
const isOpen = computed(() => isRemote.value || !!props.event);
const detail = ref(null), loading = ref(false), error = ref(""), imageFailed = ref(false);
const displayed = computed(() => isRemote.value ? detail.value : props.event);
let controller;
async function loadDetail(refreshAvailability = false) {
  controller?.abort();
  if (!isRemote.value) { loading.value = false; error.value = ""; detail.value = null; return; }
  const id = String(props.eventId);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) > 2147483647) {
    detail.value = null; loading.value = false; error.value = "El enlace del evento no es válido."; return;
  }
  const current = controller = new AbortController();
  loading.value = true; error.value = ""; detail.value = null; imageFailed.value = false;
  try {
    const result = await getEventDetail(id, current.signal);
    if (refreshAvailability === true && result.estado !== "Borrador") {
      const availability = await getEventAvailability(id, current.signal);
      result.cupos = availability.cuposDisponibles;
      if (["Disponible", "Agotado"].includes(result.estadoCompra)) {
        result.estadoCompra = availability.agotado ? "Agotado" : "Disponible";
        result.puedeComprar = !availability.agotado;
        result.mensajeCompra = availability.agotado ? "Agotado" : "Comprar";
      }
    }
    if (!current.signal.aborted) detail.value = result;
  } catch (err) {
    if (!current.signal.aborted) error.value = getErrorMessage(err);
  } finally { if (!current.signal.aborted) loading.value = false; }
}
watch(() => [props.eventId, session.value?.token], () => loadDetail(), { immediate: true });
watch(() => props.event?.imagen, () => { imageFailed.value = false; });
onBeforeUnmount(() => controller?.abort());
</script>
<style scoped>
.detail-image { width: 100%; max-height: 240px; object-fit: cover; border-radius: 12px; margin-bottom: 20px; }
.detail-description { white-space: pre-line; overflow-wrap: anywhere; }
.review-item { border-top: 1px solid var(--border); padding: 16px 0; overflow-wrap: anywhere; }
</style>
