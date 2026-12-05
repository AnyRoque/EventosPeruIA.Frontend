<template>
  <q-page class="page-content checkout-page">
    <q-btn flat no-caps icon="arrow_back" label="Volver a explorar" to="/explorar" />
    <div class="page-heading q-mt-lg"><div><p class="eyebrow">TU PRÓXIMA EXPERIENCIA</p><h1>Consigue tus entradas</h1><p class="muted">Revisa tu pedido antes de confirmar.</p></div></div>
    <div v-if="loading" role="status"><q-spinner color="primary" /> Cargando evento…</div>
    <q-banner v-else-if="loadError" rounded class="demo-banner" role="alert">{{ loadError }}<template #action><q-btn flat no-caps label="Reintentar" @click="load" /></template></q-banner>
    <div v-else-if="event" class="checkout-grid">
      <q-card flat bordered class="checkout-card">
        <q-card-section>
          <q-badge outline color="secondary">{{ event.categoria }}</q-badge>
          <h2>{{ event.titulo }}</h2>
          <p class="event-meta"><q-icon name="event" /> {{ formatDate(event.fecha) }} · {{ event.fecha.slice(11, 16) }}</p>
          <p class="event-meta"><q-icon name="place" /> {{ event.lugar }}, {{ event.distrito }}</p>
          <q-separator class="q-my-lg" />
          <p class="muted">Precio por entrada <strong class="float-right">{{ formatPrice(price) }}</strong></p>
          <q-input v-model.number="quantity" outlined type="number" label="Cantidad de entradas" min="1" :max="maxQuantity" :disable="busy || !!attempt" />
          <p class="muted q-mt-sm">Hasta 10 por compra · {{ event.cupos }} cupos disponibles</p>
          <div class="order-total"><span>Total</span><strong>{{ formatPrice(price * (Number(quantity) || 0)) }}</strong></div>
          <p class="muted">El importe definitivo es el que confirma el servidor.</p>
        </q-card-section>
      </q-card>
      <q-card flat bordered class="checkout-card">
        <q-card-section>
          <q-banner class="demo-banner q-mb-lg" rounded><strong>Pago simulado</strong><br />Usa únicamente datos de prueba. No se realiza un cargo bancario.</q-banner>
          <q-banner v-if="attempt && !rejected" class="demo-banner q-mb-md" rounded>Hay un intento pendiente. Conservamos su cantidad para reintentarlo sin duplicar la compra. También puedes revisar <router-link to="/mis-entradas">Mis entradas</router-link>.</q-banner>
          <q-banner v-if="!event.puedeComprar && !attempt" class="demo-banner q-mb-md">{{ event.mensajeCompra }}</q-banner>
          <q-banner v-if="error" class="demo-banner q-mb-md" role="alert">{{ error }}</q-banner>
          <q-form @submit="submit" class="form-stack">
            <template v-if="price > 0">
              <h2>Datos de prueba</h2>
              <q-input v-model="payment.titularTarjeta" outlined label="Titular de la tarjeta" maxlength="100" autocomplete="off" :disable="busy" />
              <q-input v-model="payment.numeroTarjeta" outlined label="Número de tarjeta" mask="################" inputmode="numeric" autocomplete="off" :disable="busy" />
              <div class="row q-col-gutter-md">
                <div class="col-6"><q-input v-model="payment.vencimiento" outlined label="Vencimiento MM/AA" mask="##/##" placeholder="12/30" inputmode="numeric" autocomplete="off" :disable="busy" /></div>
                <div class="col-6"><q-input v-model="payment.cvv" outlined type="password" label="CVV" maxlength="3" inputmode="numeric" autocomplete="off" :disable="busy" /></div>
              </div>
              <q-btn flat no-caps color="secondary" label="Completar datos de prueba" :disable="busy" @click="fillDemo" />
            </template>
            <p v-else>Este evento es gratuito. No necesitas datos de tarjeta.</p>
            <q-checkbox v-model="confirmed" :disable="busy" :label="`Confirmo ${quantity} entrada(s) por ${formatPrice(price * (Number(quantity) || 0))}`" />
            <q-btn v-if="rejected" outline no-caps label="Iniciar otro intento" @click="restart" />
            <q-btn v-else type="submit" color="primary" unelevated no-caps :disable="busy || !confirmed || (!event.puedeComprar && !attempt)" :label="busy ? 'Procesando...' : attempt ? 'Reintentar la misma compra' : price > 0 ? 'Confirmar compra simulada' : 'Confirmar entradas gratuitas'" />
          </q-form>
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import { getEventDetail, getEventAvailability } from '../api/events.js';
import { buyTickets } from '../api/purchases.js';
import { getErrorMessage } from '../api/axios.js';
import { session } from '../state/session.js';
import { refreshNotificationCount } from '../state/notifications.js';
import { formatDate, formatPrice } from '../state/demo.js';
import { readAttempt, rememberAttempt, forgetAttempt, paymentError, purchasePayload } from '../utils/checkout.js';
const route = useRoute(), router = useRouter();
const event = ref(null), loading = ref(false), loadError = ref(''), error = ref(''), busy = ref(false), rejected = ref(false);
const quantity = ref(1), confirmed = ref(false), attempt = ref(null);
const payment = reactive({ titularTarjeta: '', numeroTarjeta: '', vencimiento: '', cvv: '' });
const price = computed(() => attempt.value?.precio ?? event.value?.precio ?? 0);
const maxQuantity = computed(() => Math.min(10, Math.max(1, event.value?.cupos || 0)));
let controller, disposed = false;
function clearPayment() { Object.keys(payment).forEach(key => { payment[key] = ''; }); }
function fillDemo() { Object.assign(payment, { titularTarjeta: 'USUARIO DE PRUEBA', numeroTarjeta: '4111111111111111', vencimiento: `12/${String(new Date().getFullYear() + 2).slice(-2)}`, cvv: '123' }); }
async function load() {
  controller?.abort(); const current = controller = new AbortController();
  event.value = null; loadError.value = ''; error.value = ''; confirmed.value = false; rejected.value = false; clearPayment();
  const id = Number(route.params.id), user = session.value?.idUsuario;
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) { loadError.value = 'El evento no es válido.'; return; }
  attempt.value = readAttempt(user, id); quantity.value = attempt.value?.cantidad || 1;
  loading.value = true;
  try { const data = await getEventDetail(id, current.signal); if (!current.signal.aborted) event.value = data; }
  catch (err) { if (!current.signal.aborted) loadError.value = getErrorMessage(err); }
  finally { if (!current.signal.aborted) loading.value = false; }
}
function restart() {
  forgetAttempt(session.value.idUsuario, event.value.id); attempt.value = null; rejected.value = false; error.value = ''; confirmed.value = false;
}
async function submit() {
  if (busy.value || !confirmed.value || rejected.value) return;
  error.value = '';
  if (!attempt.value && (!event.value.puedeComprar || !Number.isInteger(quantity.value) || quantity.value < 1 || quantity.value > maxQuantity.value)) {
    error.value = `Selecciona entre 1 y ${maxQuantity.value} entradas disponibles.`; return;
  }
  const invalid = paymentError(payment, price.value); if (invalid) { error.value = invalid; return; }
  const user = session.value?.idUsuario, token = session.value?.token, id = event.value.id;
  if (!token) return;
  busy.value = true;
  try {
    attempt.value = rememberAttempt(user, id, quantity.value, price.value);
    const result = await buyTickets(purchasePayload(attempt.value, payment));
    if (disposed || token !== session.value?.token) return;
    if (!['Pagada', 'Reembolsada'].includes(result.estado)) throw new Error('La compra todavía no está confirmada. Revisa Mis entradas antes de reintentar.');
    forgetAttempt(user, id); clearPayment(); busy.value = false;
    void refreshNotificationCount();
    await router.replace({ path: '/mis-entradas', query: { compra: result.idCompra } });
  } catch (err) {
    if (disposed || token !== session.value?.token) return;
    error.value = getErrorMessage(err);
    const status = err.response?.status;
    if (status === 402) { rejected.value = true; clearPayment(); }
    else if ([400, 404, 409, 403].includes(status)) {
      forgetAttempt(user, id); attempt.value = null; confirmed.value = false;
      // Permite corregir cantidad/datos; nunca se reenvía automáticamente.
      if (status === 409) {
        try {
          const availability = await getEventAvailability(id, controller?.signal);
          if (!disposed && token === session.value?.token && event.value?.id === id) {
            event.value.cupos = availability.cuposDisponibles;
            if (availability.agotado) {
              event.value.puedeComprar = false;
              event.value.mensajeCompra = 'Este evento está agotado.';
            }
          }
        } catch {
          if (!disposed && token === session.value?.token) error.value += ' No pudimos actualizar los cupos. Recarga antes de volver a intentar.';
        }
      }
    }
  } finally { busy.value = false; }
}
watch(() => [route.params.id, session.value?.token], load, { immediate: true });
onBeforeRouteLeave(() => !busy.value || !session.value);
onBeforeUnmount(() => { disposed = true; controller?.abort(); clearPayment(); });
</script>
<style scoped>
.checkout-page { max-width: 1100px; }
.checkout-grid { display: grid; grid-template-columns: 1fr 1.2fr; gap: 28px; align-items: start; }
.checkout-card { background: #101626; border-color: var(--border); border-radius: 20px; }
.q-card__section { padding: 28px; } h2 { font-size: 25px; }
.order-total { border-top: 1px solid var(--border); margin-top: 26px; padding-top: 24px; display: flex; justify-content: space-between; font-size: 24px; }
.order-total strong { color: #ff9bd0; } a { color: #edbb58; }
@media(max-width: 760px) { .checkout-grid { grid-template-columns: 1fr; } .q-card__section { padding: 22px; } }
</style>
