<template>
  <q-page class="page-content tickets-page">
    <div class="section-heading page-heading"><div><p class="eyebrow">TUS EXPERIENCIAS, EN UN SOLO LUGAR</p><h1>Mis entradas</h1><p class="muted">Consulta tus entradas y lleva tu QR al evento.</p></div><q-btn flat no-caps icon="refresh" label="Actualizar" :disable="loading || !!downloading" @click="load" /></div>
    <q-banner v-if="actionError" rounded class="demo-banner q-mb-lg" role="alert">{{ actionError }}</q-banner>
    <q-banner v-if="purchase" rounded class="demo-banner q-mb-lg">
      <strong>{{ purchase.estado === 'Pagada' ? 'Compra confirmada' : 'Compra ' + purchase.estado }} · {{ purchase.numeroCompra }}</strong>
      <p>{{ purchase.evento }} · {{ purchase.cantidad }} entrada(s) · {{ formatPrice(purchase.montoTotal) }}</p>
      <q-btn v-if="purchase.entradas?.length" outline no-caps icon="download" label="Descargar PDF de la compra" :loading="downloading === 'compra'" :disable="!!downloading" @click="download(null, purchase)" />
    </q-banner>
    <q-banner v-if="purchaseError" rounded class="demo-banner q-mb-lg" role="alert">{{ purchaseError }}</q-banner>
    <div class="ticket-filters q-mb-lg">
      <q-input v-model="search" outlined clearable label="Buscar evento o número de compra"><template #prepend><q-icon name="search" /></template></q-input>
      <q-select v-model="filter" outlined label="Estado de entrada" :options="filters" emit-value map-options />
    </div>
    <div v-if="loading" class="empty-state" role="status"><q-spinner color="primary" size="40px" /><p>Cargando tus entradas…</p></div>
    <div v-else-if="error" class="empty-state" role="alert"><h2>No pudimos cargar tus entradas</h2><p>{{ error }}</p><q-btn color="primary" no-caps label="Reintentar" @click="load" /></div>
    <div v-else-if="!items.length" class="empty-state"><q-icon name="confirmation_number" size="54px" color="secondary" /><h2>Aún no tienes entradas</h2><p class="muted">Encuentra tu próximo plan y compra desde el detalle del evento.</p><q-btn color="primary" no-caps label="Explorar eventos" to="/explorar" /></div>
    <div v-else-if="!filtered.length" class="empty-state"><h2>No hay entradas con esos filtros</h2><q-btn flat no-caps label="Limpiar filtros" @click="search = ''; filter = 'Todas'" /></div>
    <template v-else>
      <p class="muted">{{ filtered.length }} entrada(s)</p>
      <div class="ticket-grid">
        <q-card v-for="ticket in filtered" :key="ticket.idEntrada" flat bordered class="ticket-card">
          <q-card-section>
            <div class="row items-center justify-between q-mb-md"><q-badge outline :color="ticketStatus(ticket).color">{{ ticketStatus(ticket).label }}</q-badge><small class="muted">{{ ticket.numeroCompra }}</small></div>
            <h2>{{ ticket.evento }}</h2>
            <p class="event-meta"><q-icon name="event" /> {{ formatDate(ticket.fechaHoraInicio) }} · {{ ticket.fechaHoraInicio.slice(11,16) }}</p>
            <p class="event-meta"><q-icon name="place" /> {{ ticket.lugar }}</p>
            <p class="muted">{{ ticket.asistente }} · Entrada {{ ticket.numeroEntrada }} de {{ ticket.totalEntradas }}</p>
            <p v-if="new Date(ticket.fechaHoraInicio) < new Date()" class="muted">La fecha de inicio de este evento ya pasó.</p>
            <q-banner v-if="ticket.eventoCancelado || ticket.estado === 'Anulada'" class="demo-banner q-my-md" rounded>
              {{ ticket.motivoCancelacion || 'Esta entrada fue anulada.' }}
              <div v-if="ticket.montoDevuelto !== null && ticket.montoDevuelto !== undefined">Reembolso: {{ formatPrice(ticket.montoDevuelto) }}</div>
            </q-banner>
            <div class="ticket-bottom"><strong>{{ formatPrice(ticket.precioPagado) }}</strong><div class="row q-gutter-sm">
              <q-btn v-if="ticket.estado === 'Utilizada' && !ticket.eventoCancelado" color="secondary" outline no-caps icon="star" label="Calificar" :to="{ path: '/explorar', query: { evento: ticket.idEvento } }" />
              <q-btn v-if="ticketStatus(ticket).qr" color="primary" unelevated no-caps icon="qr_code_2" label="Ver QR" @click="selected = ticket" />
              <q-btn outline no-caps icon="download" label="PDF" :aria-label="`Descargar PDF de entrada ${ticket.numeroEntrada} de ${ticket.evento}`" :loading="downloading === ticket.idEntrada" :disable="!!downloading" @click="download(ticket)" />
            </div></div>
          </q-card-section>
        </q-card>
      </div>
    </template>
    <q-dialog :model-value="!!selected" @update:model-value="value => !value && (selected = null)">
      <q-card v-if="selected" class="qr-dialog">
        <q-card-section class="row items-center justify-between"><q-badge outline color="positive">Entrada válida</q-badge><q-btn flat round icon="close" aria-label="Cerrar QR" v-close-popup /></q-card-section>
        <q-card-section class="text-center"><h2>{{ selected.evento }}</h2><p class="muted">{{ selected.asistente }} · {{ selected.numeroEntrada }}/{{ selected.totalEntradas }}</p><TicketQr :code="selected.codigoEntrada" /><p class="muted q-mt-md">Muestra este QR al ingresar. Evita compartirlo.</p><small class="ticket-code">{{ selected.codigoEntrada }}</small></q-card-section>
        <q-card-actions align="center"><q-btn color="primary" no-caps label="Descargar PDF" icon="download" :loading="downloading === selected.idEntrada" :disable="!!downloading" @click="download(selected)" /></q-card-actions>
        <q-card-section v-if="actionError" role="alert">{{ actionError }}</q-card-section>
      </q-card>
    </q-dialog>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getMyTickets, getPurchase, getTicketPdf, getPurchasePdf, savePdf } from '../api/purchases.js';
import { getErrorMessage } from '../api/axios.js';
import { session } from '../state/session.js';
import { formatDate, formatPrice } from '../state/demo.js';
import { ticketStatus } from '../utils/checkout.js';
import TicketQr from '../components/TicketQr.vue';
const route = useRoute();
const items = ref([]), purchase = ref(null), selected = ref(null), loading = ref(false), error = ref(''), purchaseError = ref(''), actionError = ref('');
const downloading = ref(null), search = ref(''), filter = ref('Todas');
const filters = [{ label: 'Todas', value: 'Todas' }, { label: 'Válidas', value: 'Válida' }, { label: 'Utilizadas', value: 'Utilizada' }, { label: 'Anuladas', value: 'Anulada' }];
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const filtered = computed(() => items.value.filter(t => (filter.value === 'Todas' || ticketStatus(t).label === filter.value) && normalize(`${t.evento} ${t.numeroCompra}`).includes(normalize(search.value))));
let controller, downloadController;
async function load() {
  controller?.abort(); downloadController?.abort(); const current = controller = new AbortController();
  items.value = []; purchase.value = null; selected.value = null; error.value = ''; purchaseError.value = ''; actionError.value = ''; loading.value = true;
  const token = session.value?.token; if (!token) { loading.value = false; return; }
  const id = String(route.query.compra || '');
  const purchaseTask = id && /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647
    ? getPurchase(id, current.signal).then(data => { if (!current.signal.aborted && token === session.value?.token) purchase.value = data; })
      .catch(err => { if (!current.signal.aborted && token === session.value?.token) purchaseError.value = getErrorMessage(err); }) : Promise.resolve();
  try {
    const data = await getMyTickets(current.signal);
    if (!current.signal.aborted && token === session.value?.token) items.value = data;
    await purchaseTask;
  } catch (err) { if (!current.signal.aborted && token === session.value?.token) error.value = getErrorMessage(err); }
  finally { if (!current.signal.aborted) loading.value = false; }
}
async function download(ticket, order) {
  if (downloading.value) return;
  const token = session.value?.token, current = downloadController = new AbortController();
  downloading.value = ticket?.idEntrada || 'compra'; actionError.value = '';
  try {
    const blob = ticket ? await getTicketPdf(ticket.idEntrada, current.signal) : await getPurchasePdf(order.idCompra, current.signal);
    if (!current.signal.aborted && token === session.value?.token) savePdf(blob, ticket ? `entrada-${ticket.idEntrada}.pdf` : `compra-${order.idCompra}.pdf`);
  } catch (err) { if (!current.signal.aborted && token === session.value?.token) actionError.value = getErrorMessage(err); }
  finally { downloading.value = null; }
}
watch(() => [session.value?.token, route.query.compra], () => { search.value = ''; filter.value = 'Todas'; load(); }, { immediate: true });
onBeforeUnmount(() => { controller?.abort(); downloadController?.abort(); });
</script>
<style scoped>
.tickets-page { max-width: 1300px; }
.ticket-filters { display: grid; grid-template-columns: 1fr 240px; gap: 18px; }
.ticket-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.ticket-card, .qr-dialog { background: #101626; border: 1px solid var(--border); border-radius: 20px; }
.ticket-card h2 { font-size: 24px; line-height: 1.3; margin: 16px 0; }
.ticket-card .q-card__section { padding: 26px; }
.ticket-bottom { border-top: 1px dashed #ffffff30; padding-top: 22px; margin-top: 22px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
.ticket-bottom strong { font-size: 25px; }
.qr-dialog { width: 430px; max-width: 94vw; padding-bottom: 20px; }
.qr-dialog h2 { font-size: 25px; }.ticket-code { overflow-wrap: anywhere; color: #8d9ab2; }
@media(max-width: 760px) { .ticket-grid, .ticket-filters { grid-template-columns: 1fr; } }
</style>
