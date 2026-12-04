<template>
  <q-dialog :model-value="true" persistent>
    <q-card class="detail-dialog">
      <q-card-section class="row items-center justify-between"><h2>Cancelar evento</h2><q-btn flat round icon="close" aria-label="Cerrar cancelación" :disable="busy" @click="$emit('close')" /></q-card-section>
      <q-card-section>
        <p>Vas a cancelar <strong>{{ event.nombre }}</strong>.</p>
        <p v-if="loading" role="status">Consultando entradas y devoluciones…</p>
        <q-banner v-if="error" rounded class="demo-banner q-mb-md" role="alert">{{ error }}</q-banner>
        <q-btn v-if="!loading && !summary" no-caps color="primary" label="Reintentar resumen" @click="load" />
        <template v-if="summary && !loading">
          <p>{{ summary.entradasVendidas }} entradas vendidas · {{ summary.totalCompradores }} compradores</p>
          <p><strong>Monto a devolver: {{ formatPrice(summary.montoADevolver) }}</strong></p>
          <p class="muted">El evento dejará de aparecer en el catálogo. El servidor anulará las entradas, registrará las devoluciones y notificará a los compradores. Esta acción no se puede deshacer desde el panel.</p>
          <q-form class="form-stack" @submit="cancel">
            <q-input v-model="reason" outlined type="textarea" label="Motivo de cancelación" maxlength="500" counter :disable="busy" :rules="[v => textLength(v, 20, 500)]" />
            <q-checkbox v-model="understood" :disable="busy" label="Entiendo que esta acción no se puede deshacer" />
            <div class="dialog-actions"><q-btn flat no-caps label="Volver" :disable="busy" @click="$emit('close')" /><q-btn type="submit" no-caps unelevated color="negative" label="Confirmar cancelación" :loading="busy" :disable="!understood || textLength(reason, 20, 500) !== true" /></div>
          </q-form>
        </template>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
<script setup>
import { onBeforeUnmount, ref } from 'vue';
import { getCancellationSummary, cancelEvent } from '../api/organizer.js';
import { getErrorMessage } from '../api/axios.js';
import { formatPrice } from '../state/demo.js';
import { textLength } from '../utils/organizer.js';
const props = defineProps({ event: {type: Object, required: true} });
const emit = defineEmits(['close', 'cancelled']);
const summary = ref(null), reason = ref(''), understood = ref(false), loading = ref(true), busy = ref(false), error = ref('');
let controller;
async function load() {
  controller?.abort(); const current = controller = new AbortController(); loading.value = true; error.value = '';
  try { const result = await getCancellationSummary(props.event.idEvento, current.signal); if (!current.signal.aborted) summary.value = result; }
  catch (err) { if (!current.signal.aborted) error.value = getErrorMessage(err); }
  finally { if (!current.signal.aborted) loading.value = false; }
}
async function cancel() {
  if (busy.value || !summary.value || !understood.value) return;
  busy.value = true; error.value = '';
  try { const result = await cancelEvent(props.event.idEvento, reason.value.trim()); emit('cancelled', result.mensaje || 'Evento cancelado.'); }
  catch (err) { error.value = getErrorMessage(err); }
  finally { busy.value = false; }
}
onBeforeUnmount(() => controller?.abort()); load();
</script>
