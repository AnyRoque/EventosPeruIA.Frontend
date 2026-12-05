<template>
  <q-page class="page-content checkin-page">
    <div class="section-heading page-heading"><div><p class="eyebrow">PANEL DEL ORGANIZADOR</p><h1>Control de ingreso</h1><p class="muted">Valida las entradas de tus eventos y consulta quiénes ingresaron.</p></div><q-btn flat no-caps icon="arrow_back" label="Mis eventos" to="/mis-eventos" :disable="state.busy" /></div>
    <div class="row items-center justify-between q-mb-lg"><p class="muted q-mb-none">Eventos del día disponibles para tu cuenta.</p><q-btn flat no-caps icon="refresh" label="Actualizar eventos" :disable="state.loading || state.busy" @click="refreshEvents" /></div>
    <div v-if="state.loading" class="empty-state" role="status"><q-spinner color="primary" size="40px" /><p>Cargando eventos…</p></div>
    <div v-else-if="state.error" class="empty-state" role="alert"><h2>No pudimos cargar los eventos</h2><p>{{ state.error }}</p><q-btn no-caps color="primary" label="Reintentar" @click="refreshEvents" /></div>
    <div v-else-if="!state.events.length" class="empty-state"><q-icon name="event_available" color="secondary" size="50px" /><h2>No tienes eventos disponibles para check-in hoy</h2><p class="muted">Aquí aparecerán tus eventos publicados del día. No es necesario crear entradas nuevas.</p><q-btn no-caps outline color="primary" label="Ver mis eventos" to="/mis-eventos" /></div>
    <template v-else>
      <q-select :model-value="state.eventId" :options="state.events" option-value="idEvento" option-label="nombre" emit-value map-options outlined label="Selecciona el evento" :disable="state.busy" @update:model-value="selectEvent" />
      <template v-if="event">
        <div class="event-context q-my-lg"><strong>{{ event.nombre }}</strong><p class="muted">{{ event.lugar }}</p><p class="muted">{{ dateTime(event.fechaHoraInicio) }} — {{ dateTime(event.fechaHoraFin) }}</p><small>El ingreso se habilita desde 3 horas antes del inicio hasta el final del evento. El servidor verifica el horario y la entrada.</small></div>
        <div class="checkin-grid">
          <q-card flat bordered class="checkin-card"><q-card-section><p class="eyebrow">VALIDACIÓN DE ENTRADAS</p><h2>Lee o ingresa el código</h2><p class="muted">Al escanear con la cámara, la entrada se valida automáticamente y, si es válida, queda utilizada. Para códigos escritos o pegados, pulsa Validar entrada.</p>
            <q-form @submit="validate"><q-input v-model="code" outlined label="Código de entrada" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autocomplete="off" spellcheck="false" maxlength="100" :disable="state.busy || !!state.result" /><p v-if="state.validationError" class="text-negative" role="alert">{{ state.validationError }}</p><q-btn type="submit" unelevated no-caps color="primary" class="full-width q-mt-md" icon="qr_code_scanner" label="Validar entrada" :loading="state.busy" :disable="!code.trim() || !!state.result" /></q-form>
            <CheckInCamera :key="state.eventId" :disabled="state.busy || !!state.result" @code="readCode" />
            <div v-if="state.result" class="checkin-result q-mt-lg" :class="state.result.status" role="status" aria-live="polite"><q-icon :name="state.result.status === 'allowed' ? 'check_circle' : state.result.status === 'rejected' ? 'cancel' : 'help'" size="38px" /><h2>{{ state.result.status === 'allowed' ? 'Acceso permitido' : state.result.status === 'rejected' ? 'Entrada rechazada' : 'Resultado sin confirmar' }}</h2><p>{{ state.result.mensaje }}</p><template v-if="state.result.status === 'allowed'"><strong>{{ state.result.asistente }}</strong><p>Entrada {{ state.result.numeroEntrada }} de {{ state.result.totalEntradas }}</p><p>{{ dateTime(state.result.fechaUso) }}</p></template><q-btn no-caps outline label="Nueva validación" :disable="state.busy" @click="next" /></div>
          </q-card-section></q-card>
          <q-card flat bordered class="checkin-card"><q-card-section><div class="row justify-between items-center"><h2>Ingresos del evento</h2><q-btn flat round icon="refresh" aria-label="Actualizar ingresos" :disable="state.busy || state.summaryLoading" @click="model.loadSummary" /></div>
            <div v-if="state.summaryLoading" class="q-py-lg" role="status"><q-spinner color="primary" size="30px" /> Actualizando ingresos…</div>
            <q-banner v-else-if="state.summaryError" class="demo-banner" role="alert">{{ state.summaryError }}<template #action><q-btn flat no-caps label="Reintentar resumen" :disable="state.busy" @click="model.loadSummary" /></template></q-banner>
            <template v-else-if="state.summary"><div class="checkin-count"><strong>{{ state.summary.ingresados }}</strong><span>/ {{ state.summary.vendidas }}</span></div><p class="muted">Ingresaron / entradas vendidas</p><h3>Últimos ingresos</h3><q-list separator v-if="state.summary.ultimosIngresos.length"><q-item v-for="(item,index) in state.summary.ultimosIngresos" :key="index"><q-item-section avatar><q-icon name="how_to_reg" color="secondary" /></q-item-section><q-item-section><q-item-label>{{ item.asistente }}</q-item-label><q-item-label caption class="muted">Entrada {{ item.numeroEntrada }} · {{ dateTime(item.fechaHora) }}</q-item-label></q-item-section></q-item></q-list><p v-else class="muted">Todavía no se han registrado ingresos.</p></template>
          </q-card-section></q-card>
        </div>
      </template>
    </template>
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { session, canOrganize } from '../state/session.js';
import { createCheckInState } from '../state/checkin.js';
import CheckInCamera from '../components/CheckInCamera.vue';
const model = createCheckInState(), state = model.state, code = ref('');
const event = computed(() => state.events.find(item => item.idEvento === state.eventId));
function dateTime(value) { if (!value) return ''; const date = new Date(value); return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short'}).format(date) : 'Fecha no disponible'; }
async function readCode(value) { if (state.busy || state.loading || state.result) return; code.value = value; await validate(); }
function selectEvent(id) { code.value = ''; model.selectEvent(id); }
function refreshEvents() { code.value = ''; model.loadEvents(); }
function next() { if (!state.busy) { code.value = ''; model.next(); } }
async function validate() { await model.validate(code.value); }
watch(() => [session.value?.token, canOrganize.value], () => { code.value = ''; model.reset(); }, { immediate:true });
onBeforeUnmount(model.dispose);
</script>
<style scoped>
.checkin-grid { display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); gap:24px; }
.checkin-card { background:#101626; border:1px solid var(--border); border-radius:20px; }.checkin-card .q-card__section { padding:26px; }
.checkin-card h2 { font-size:25px; margin:0 0 15px; }.checkin-card h3 { font-size:19px; }.checkin-card p { line-height:1.6; }
.event-context strong { font-size:21px; }.event-context p { margin:8px 0; }.event-context small { color:var(--muted); }
.checkin-result { border:1px solid; border-radius:16px; padding:22px; overflow-wrap:anywhere; }.checkin-result h2 { margin-top:12px; }
.allowed { border-color:#21ba85; background:#0b2927; }.rejected { border-color:#e76a89; background:#301723; }.uncertain { border-color:#e9b949; background:#302817; }
.checkin-count { display:flex; align-items:baseline; gap:12px; margin-top:20px; }.checkin-count strong { font-size:60px; color:#ff8dca; }.checkin-count span { font-size:24px; color:var(--muted); }
@media(max-width:850px) { .checkin-grid { grid-template-columns:1fr; }.checkin-card .q-card__section { padding:20px; } }
</style>
