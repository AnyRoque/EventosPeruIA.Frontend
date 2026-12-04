<template>
  <section v-if="visible" class="q-mt-lg" aria-labelledby="titulo-opiniones">
    <h3 id="titulo-opiniones">Opiniones</h3>
    <div v-if="resumen.totalResenas > 0" class="row items-center q-gutter-sm q-mb-sm">
      <q-rating :model-value="resumen.promedioCalificacion" readonly size="22px" color="amber" icon="star_border" icon-selected="star" icon-half="star_half" />
      <strong>{{ resumen.promedioCalificacion }}/5</strong>
      <span class="muted">· {{ resumen.totalResenas }} reseña(s)</span>
    </div>

    <q-banner v-if="error" rounded class="demo-banner q-mb-md" role="alert">{{ error }}</q-banner>
    <q-banner v-if="exito" rounded class="demo-banner q-mb-md" role="status">{{ exito }}</q-banner>

    <!-- Formulario: solo quien asistió puede calificar, una vez finalizado y hasta 30 días después (lo valida la API) -->
    <q-form v-if="puedeOpinar && (!miResena || editando)" class="review-form q-mb-md" @submit.prevent="guardar">
      <strong>{{ editando ? 'Editar mi reseña' : '¿Asististe? Califica el evento' }}</strong>
      <q-rating v-model="calificacion" size="30px" color="amber" icon="star_border" icon-selected="star" class="q-my-sm" aria-label="Calificación de 1 a 5 estrellas" />
      <q-input v-model="comentario" outlined type="textarea" autogrow counter maxlength="500" label="Tu comentario (10 a 500 caracteres)"
        :rules="[v => (v?.trim().length ?? 0) >= 10 || 'Escribe al menos 10 caracteres']" lazy-rules />
      <div class="row justify-end q-gutter-sm">
        <q-btn v-if="editando" flat no-caps label="Cancelar" :disable="guardando" @click="cancelarEdicion" />
        <q-btn type="submit" color="primary" unelevated no-caps :loading="guardando" :disable="!calificacion"
          :label="editando ? 'Guardar cambios' : 'Publicar reseña'" />
      </div>
    </q-form>

    <p v-if="asistio && !dentroDelPlazo && !miResena" class="muted">El plazo para calificar este evento ({{ PLAZO_DIAS }} días después de su realización) ya terminó.</p>
    <p v-if="cargando" class="muted" role="status">Cargando opiniones…</p>
    <p v-else-if="resumen.totalResenas === 0" class="muted">Aún no hay opiniones de este evento.</p>

    <article v-for="r in resumen.resenas" :key="r.idResena" class="review-item">
      <div class="row items-center no-wrap">
        <strong class="col">{{ r.nombreUsuario }}</strong>
        <q-rating :model-value="r.calificacion" readonly size="16px" color="amber" icon="star_border" icon-selected="star" />
      </div>
      <p class="q-my-xs">{{ r.comentario }}</p>
      <small class="muted">{{ formatDate(r.fechaCreacion) }}<template v-if="r.fechaModificacion"> · editada</template></small>
      <div v-if="esMia(r) && !editando" class="q-mt-xs">
        <q-btn flat dense no-caps size="sm" color="secondary" icon="edit" label="Editar" @click="empezarEdicion(r)" />
        <q-btn flat dense no-caps size="sm" color="negative" icon="delete" label="Eliminar" :loading="eliminando" @click="confirmarEliminar = true" />
      </div>
    </article>

    <q-dialog v-model="confirmarEliminar">
      <q-card style="width: 360px; max-width: 92vw">
        <q-card-section><strong>¿Eliminar tu reseña?</strong><p class="muted q-mb-none">Esta acción no se puede deshacer.</p></q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps label="Volver" />
          <q-btn v-close-popup unelevated no-caps color="negative" label="Eliminar" @click="eliminar" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </section>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { formatDate } from '../state/demo.js';
import { getErrorMessage } from '../api/axios.js';
import { session } from '../state/session.js';
import { getResenas, crearResena, editarResena, eliminarResena } from '../api/resenas.js';

const props = defineProps({ evento: { type: Object, required: true } });

const resumen = ref({ promedioCalificacion: 0, totalResenas: 0, resenas: [] });
const cargando = ref(false), guardando = ref(false), eliminando = ref(false);
const error = ref(''), exito = ref('');
const calificacion = ref(0), comentario = ref('');
const editando = ref(null), confirmarEliminar = ref(false);
let controller;

// Criterios 1 a 3: evento finalizado (no cancelado), con entradas del usuario y dentro de los 30 días.
// El organizador no tiene entradas de su propio evento, así que no ve el formulario.
// La API confirma además que la entrada fue «Utilizada» en el check-in.
const PLAZO_DIAS = 30;
const dentroDelPlazo = computed(() => {
  const fin = new Date(props.evento.fechaHoraFin);
  return Number.isFinite(fin.getTime()) && Date.now() <= fin.getTime() + PLAZO_DIAS * 24 * 60 * 60 * 1000;
});
const asistio = computed(() => props.evento.estadoCompra === 'Realizado' && props.evento.misEntradas > 0 && !!session.value?.roles?.includes('Asistente'));
const puedeOpinar = computed(() => asistio.value && dentroDelPlazo.value);
const esMia = r => r.idUsuario === session.value?.idUsuario;
const miResena = computed(() => resumen.value.resenas.find(esMia));
const visible = computed(() => resumen.value.totalResenas > 0 || puedeOpinar.value || props.evento.estadoCompra === 'Realizado');

async function cargar() {
  controller?.abort();
  const actual = controller = new AbortController();
  cargando.value = true;
  try {
    const datos = await getResenas(props.evento.id, actual.signal);
    if (!actual.signal.aborted) resumen.value = datos;
  } catch (err) {
    if (!actual.signal.aborted) error.value = getErrorMessage(err);
  } finally { if (!actual.signal.aborted) cargando.value = false; }
}

function limpiarFormulario() { calificacion.value = 0; comentario.value = ''; editando.value = null; }
function empezarEdicion(r) { editando.value = r; calificacion.value = r.calificacion; comentario.value = r.comentario; exito.value = ''; error.value = ''; }
function cancelarEdicion() { limpiarFormulario(); }

async function guardar() {
  if (guardando.value) return;
  guardando.value = true; error.value = ''; exito.value = '';
  try {
    const datos = { calificacion: calificacion.value, comentario: comentario.value };
    const respuesta = editando.value
      ? await editarResena(editando.value.idResena, datos)
      : await crearResena({ idEvento: props.evento.id, ...datos });
    exito.value = respuesta?.mensaje || 'Gracias por tu reseña';
    limpiarFormulario();
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    guardando.value = false;
    cargar();
  }
}

async function eliminar() {
  if (!miResena.value || eliminando.value) return;
  eliminando.value = true; error.value = ''; exito.value = '';
  try {
    exito.value = (await eliminarResena(miResena.value.idResena))?.mensaje || 'Reseña eliminada.';
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    eliminando.value = false;
    cargar();
  }
}

watch(() => [props.evento.id, session.value?.token], () => { limpiarFormulario(); error.value = ''; exito.value = ''; cargar(); }, { immediate: true });
onBeforeUnmount(() => controller?.abort());
</script>
<style scoped>
.review-form { border: 1px solid var(--border); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; }
.review-item { border-top: 1px solid var(--border); padding: 16px 0; overflow-wrap: anywhere; }
</style>
