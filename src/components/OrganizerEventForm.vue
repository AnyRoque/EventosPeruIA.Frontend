<template>
  <q-dialog :model-value="true" persistent>
    <q-card class="event-form-dialog">
      <q-card-section class="row justify-between items-center">
        <h2>{{ event ? 'Editar evento' : 'Crear evento' }}</h2>
        <q-btn flat round icon="close" aria-label="Cerrar formulario" :disable="busy" @click="$emit('close')" />
      </q-card-section>
      <q-card-section v-if="loading" class="text-center" role="status"><q-spinner color="primary" size="40px" /><p>Cargando formulario…</p></q-card-section>
      <q-card-section v-else-if="loadError" role="alert">
        <p>{{ loadError }}</p><q-btn label="Reintentar" no-caps color="primary" @click="load" />
      </q-card-section>
      <q-card-section v-else>
        <q-banner v-if="error" rounded class="demo-banner q-mb-md" role="alert">{{ error }}
          <ul v-if="fieldErrors.length"><li v-for="message in fieldErrors" :key="message">{{ message }}</li></ul>
        </q-banner>
        <q-form class="form-stack" @submit="save">
          <q-input v-model="form.nombre" outlined label="Nombre del evento *" maxlength="150" :disable="busy" :rules="[v => textLength(v, 5, 150)]" />
          <q-input v-model="form.descripcion" outlined type="textarea" rows="3" label="Descripción *" maxlength="1000" counter :disable="busy" :rules="[v => textLength(v, 20, 1000)]" />
          <div class="form-grid">
            <q-select v-model="form.idCategoria" outlined label="Categoría *" :options="categoryOptions" option-label="nombre" option-value="idCategoria" emit-value map-options :disable="busy" :rules="[v => !!v || 'Selecciona una categoría.']" />
            <q-select v-model="form.departamento" outlined label="Departamento *" :options="departments" :disable="busy" :rules="[v => !!v || 'Selecciona un departamento.']" />
          </div>
          <q-input v-model="form.distrito" outlined label="Distrito *" maxlength="50" :disable="busy" :rules="[v => textLength(v, 1, 50)]" />
          <q-input v-model="form.direccion" outlined label="Dirección *" maxlength="250" :disable="busy" :rules="[v => textLength(v, 5, 250)]" />
          <div class="form-grid">
            <q-input v-model="form.fechaHoraInicio" outlined type="datetime-local" step="1" stack-label label="Inicio *" :disable="busy" :rules="[futureRule]" />
            <q-input v-model="form.fechaHoraFin" outlined type="datetime-local" step="1" stack-label label="Fin *" :disable="busy" :rules="[v => endRule(v, form.fechaHoraInicio)]" />
          </div>
          <div class="form-grid">
            <q-input v-model="form.aforoMaximo" outlined type="number" step="1" :min="minimumCapacity" max="10000" label="Aforo *" :disable="busy" :rules="[v => capacityRule(v, minimumCapacity)]" />
            <q-input v-model="form.precio" outlined type="number" min="0" max="9999.99" step="0.01" label="Precio (S/) *" :disable="busy" :rules="[priceRule]" />
          </div>
          <p v-if="event" class="muted">{{ event.entradasVendidas }} entradas vendidas. El nuevo precio se aplica a compras nuevas.</p>
          <q-toggle v-if="!event" v-model="form.publicar" label="Publicar al guardar" :disable="busy" />
          <p v-if="!event" class="muted">{{ form.publicar ? 'El evento aparecerá en el catálogo.' : 'Se guardará como borrador para que puedas revisarlo antes de publicarlo.' }} Después de guardar puedes añadir su portada desde Mis eventos.</p>
          <p v-else-if="event.estado === 'Borrador'" class="muted">Guardar conserva el borrador. Puedes publicarlo desde Mis eventos.</p>
          <div class="dialog-actions">
            <q-btn flat no-caps label="Volver" :disable="busy" @click="$emit('close')" />
            <q-btn type="submit" color="primary" unelevated no-caps :label="event ? 'Guardar cambios' : form.publicar ? 'Crear y publicar' : 'Guardar borrador'" :loading="busy" />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue';
import { useQuasar } from 'quasar';
import { getCategories, getEventDetail } from '../api/events.js';
import { saveEvent } from '../api/organizer.js';
import { getErrorMessage, getFieldErrors } from '../api/axios.js';
import { departments } from '../utils/registration.js';
import { textLength, capacityRule, priceRule, futureRule, endRule, eventPayload } from '../utils/organizer.js';
const props = defineProps({ event: Object });
const emit = defineEmits(['close', 'saved']);
const $q = useQuasar();
const form = reactive({ nombre: '', descripcion: '', idCategoria: null, departamento: 'Lima', distrito: '', direccion: '', fechaHoraInicio: '', fechaHoraFin: '', aforoMaximo: 100, precio: 0, publicar: false });
const categoryOptions = ref([]), loading = ref(true), loadError = ref(''), error = ref(''), fieldErrors = ref([]), busy = ref(false);
const minimumCapacity = computed(() => Math.max(1, props.event?.entradasVendidas || 0));
let controller;
async function load() {
  controller?.abort(); const current = controller = new AbortController();
  loading.value = true; loadError.value = '';
  try {
    const [categories, detail] = await Promise.all([getCategories(current.signal), props.event ? getEventDetail(props.event.idEvento, current.signal) : null]);
    if (current.signal.aborted) return;
    categoryOptions.value = categories;
    if (detail) {
      if (!categories.some(c => c.idCategoria === detail.idCategoria)) categoryOptions.value = [...categories, { idCategoria: detail.idCategoria, nombre: detail.categoria + ' (inactiva)' }];
      for (const key of Object.keys(form)) if (key in detail) form[key] = detail[key];
      form.fechaHoraInicio = detail.fechaHoraInicio.slice(0, 19); form.fechaHoraFin = detail.fechaHoraFin.slice(0, 19);
    }
  } catch (err) { if (!current.signal.aborted) loadError.value = getErrorMessage(err); }
  finally { if (!current.signal.aborted) loading.value = false; }
}
function confirmCapacity(anterior, nuevo) {
  return new Promise(resolve => $q.dialog({ title: 'Cambiar aforo', message: `¿Deseas cambiar el aforo de ${anterior} a ${nuevo}?`, persistent: true, cancel: { label: 'Volver' }, ok: { label: 'Cambiar aforo', color: 'primary' } }).onOk(() => resolve(true)).onCancel(() => resolve(false)));
}
function confirmSchedule(message) {
  return new Promise(resolve => $q.dialog({ title: 'Confirmar cambio de programación', message: message.replace(/Vuelve a enviar.*$/s, '¿Deseas guardar estos cambios y notificar a los compradores?'), persistent: true, cancel: {label:'Volver'}, ok: {label:'Confirmar cambios',color:'primary'} }).onOk(() => resolve(true)).onCancel(() => resolve(false)));
}
async function save() {
  if (busy.value) return;
  // US-10: confirmar antes de reducir el aforo
  const anterior = props.event?.aforoMaximo, nuevo = Number(form.aforoMaximo);
  if (anterior && nuevo < anterior && !await confirmCapacity(anterior, nuevo)) return;
  busy.value = true; error.value = ''; fieldErrors.value = [];
  const payload = eventPayload(form);
  try {
    let result;
    try { result = await saveEvent(props.event?.idEvento, payload); }
    catch (err) {
      if (props.event && err.response?.status === 409 && /confirmarCambios=true/.test(err.response?.data?.mensaje || '')) {
        if (!await confirmSchedule(err.response.data.mensaje)) return;
        result = await saveEvent(props.event.idEvento, { ...payload, confirmarCambios: true });
      } else throw err;
    }
    emit('saved', result.mensaje || 'Evento guardado correctamente.');
  } catch (err) { error.value = getErrorMessage(err); fieldErrors.value = Object.values(getFieldErrors(err)); }
  finally { busy.value = false; }
}
onBeforeUnmount(() => controller?.abort());
load();
</script>
