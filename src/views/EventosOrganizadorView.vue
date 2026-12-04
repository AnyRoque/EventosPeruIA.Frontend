<template>
  <q-page class="page-content">
    <div class="section-heading">
      <div><p class="eyebrow">PANEL DEL ORGANIZADOR</p><h1>Mis eventos</h1><p class="muted">Gestiona los eventos de tu cuenta.</p></div>
      <div class="row q-gutter-sm"><q-btn outline no-caps color="secondary" icon="qr_code_scanner" label="Control de ingreso" to="/check-in" :disable="publishing !== null" /> <q-btn outline no-caps color="secondary" icon="bar_chart" label="Reportes de ventas" to="/reportes" :disable="publishing !== null" /> <q-btn unelevated no-caps color="primary" icon="add" label="Crear evento" :disable="publishing !== null" @click="openForm()" /></div>
    </div>
    <div class="management-stats">
      <q-card v-for="stat in stats" :key="stat.label" flat bordered><q-card-section><q-icon :name="stat.icon" color="secondary" size="26px" /><strong>{{ loading || error ? '—' : stat.value }}</strong><span>{{ stat.label }}</span></q-card-section></q-card>
    </div>
    <div class="search-bar">
      <q-input v-model="search" outlined clearable label="Buscar mis eventos" class="search-input"><template #prepend><q-icon name="search" /></template></q-input>
      <q-select v-model="status" outlined label="Estado" :options="['Todos', 'Publicado', 'Borrador', 'Cancelado', 'Finalizado', 'Suspendido']" />
    </div>
    <div v-if="loading" class="empty-state" role="status"><q-spinner color="primary" size="42px" /><p>Cargando tus eventos…</p></div>
    <div v-else-if="error" class="empty-state" role="alert"><h2>No pudimos cargar tus eventos</h2><p class="muted">{{ error }}</p><q-btn color="primary" no-caps label="Reintentar" @click="load" /></div>
    <div v-else class="management-list">
      <article v-for="event in filtered" :key="event.idEvento" class="management-row">
        <div class="event-miniature"><q-icon name="festival" size="30px" /></div>
        <div class="management-info">
          <div class="row items-center q-gutter-sm"><h2>{{ event.nombre }}</h2><q-badge outline :color="event.estado === 'Publicado' ? 'positive' : event.estado === 'Borrador' ? 'warning' : 'negative'">{{ event.estado }}</q-badge></div>
          <p class="muted">{{ formatDate(event.fechaHoraInicio) }} · {{ event.fechaHoraInicio.slice(11,16) }}</p>
          <!-- US-10: aforo, vendidas, disponibles y % de ocupación (se actualiza solo) -->
          <small class="muted">Aforo {{ event.aforoMaximo }} · Vendidas {{ event.entradasVendidas }} · Disponibles {{ event.estado === 'Cancelado' ? 0 : Math.max(0, event.aforoMaximo - event.entradasVendidas) }} · {{ ocupacion(event) }}% ocupado</small>
          <q-linear-progress :value="ocupacion(event) / 100" rounded size="8px" :color="ocupacion(event) >= 100 ? 'negative' : 'secondary'" class="q-mt-xs" style="max-width: 360px" />
        </div>
        <div class="management-actions">
          <q-btn flat no-caps label="Ver" :disable="event.estado === 'Suspendido' || publishing !== null" :to="{path:'/explorar',query:{evento:String(event.idEvento)}}" />
          <q-btn flat no-caps icon="edit" label="Editar" :disable="!event.puedeEditar || publishing !== null" @click="openForm(event)" />
          <q-btn flat no-caps icon="image" label="Portada" :disable="!event.puedeEditar || publishing !== null" @click="imageTarget = event" />
          <q-btn v-if="event.estado === 'Borrador'" flat no-caps color="positive" label="Publicar" :disable="!event.puedeEditar || publishing !== null" :loading="publishing === event.idEvento" @click="publish(event)" />
          <q-btn v-if="event.estado === 'Publicado'" flat no-caps color="negative" label="Cancelar evento" :disable="!event.puedeCancelar || publishing !== null" @click="cancelTarget = event" />
        </div>
      </article>
      <div v-if="!filtered.length" class="empty-state"><q-icon name="event_note" size="48px" /><h2>{{ events.length ? 'No hay eventos con estos filtros' : 'Todavía no tienes eventos' }}</h2><q-btn v-if="events.length" flat no-caps color="secondary" label="Limpiar filtros" @click="search='';status='Todos'" /><p v-else class="muted">Crea tu primer evento y guárdalo como borrador o publícalo.</p></div>
    </div>
    <OrganizerEventForm v-if="formOpen" :event="editing" @close="formOpen=false" @saved="saved" />
    <CancelarEventoModal v-if="cancelTarget" :event="cancelTarget" @close="cancelTarget=null" @cancelled="cancelled" />
    <EventImageModal v-if="imageTarget" :event="imageTarget" @close="imageTarget=null" />
  </q-page>
</template>
<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useQuasar } from 'quasar';
import { getMyEvents, publishEvent } from '../api/organizer.js';
import { getErrorMessage } from '../api/axios.js';
import { formatDate } from '../state/demo.js';
import OrganizerEventForm from '../components/OrganizerEventForm.vue';
import CancelarEventoModal from '../components/CancelarEventoModal.vue';
import EventImageModal from '../components/EventImageModal.vue';
const $q=useQuasar(), events=ref([]), loading=ref(true), error=ref(''), search=ref(''), status=ref('Todos');
const formOpen=ref(false), editing=ref(null), cancelTarget=ref(null), imageTarget=ref(null), publishing=ref(null);
const normalize=value=>value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const filtered=computed(()=>events.value.filter(e=>(status.value==='Todos'||e.estado===status.value)&&normalize(e.nombre).includes(normalize(search.value||''))));
const stats=computed(()=>[{label:'Eventos en total',value:events.value.length,icon:'calendar_month'},{label:'Publicados',value:events.value.filter(e=>e.estado==='Publicado').length,icon:'public'},{label:'En borrador',value:events.value.filter(e=>e.estado==='Borrador').length,icon:'edit_note'}]);
let controller;
async function load(){controller?.abort();const current=controller=new AbortController();loading.value=true;error.value='';try{const result=await getMyEvents(current.signal);if(!current.signal.aborted)events.value=result;}catch(err){if(!current.signal.aborted)error.value=getErrorMessage(err);}finally{if(!current.signal.aborted)loading.value=false;}}
function openForm(event=null){editing.value=event;formOpen.value=true;}
function saved(message){formOpen.value=false;$q.notify({type:'positive',message});load();}
function cancelled(message){cancelTarget.value=null;$q.notify({type:'positive',message});load();}
function publish(event){
  if(publishing.value!==null)return;
  publishing.value=event.idEvento;
  $q.dialog({title:'Publicar evento',message:`¿Publicar «${event.nombre}» para que aparezca en el catálogo?`,persistent:true,cancel:{label:'Volver'},ok:{label:'Publicar',color:'primary'}})
    .onCancel(()=>{publishing.value=null;})
    .onOk(async()=>{try{const result=await publishEvent(event.idEvento);$q.notify({type:'positive',message:result.mensaje||'Evento publicado.'});await load();}catch(err){$q.notify({type:'negative',message:getErrorMessage(err)});}finally{publishing.value=null;}});
}
const ocupacion=e=>e.aforoMaximo>0?Math.min(100,Math.round(e.entradasVendidas*100/e.aforoMaximo)):0;
// US-10: los cupos se actualizan sin recargar la página
async function refrescar(){if(loading.value||publishing.value!==null||formOpen.value||cancelTarget.value)return;try{events.value=await getMyEvents();}catch{/* se reintenta en el siguiente ciclo */}}
const temporizador=setInterval(refrescar,15000);
onBeforeUnmount(()=>{controller?.abort();clearInterval(temporizador);});load();
// Menú «Crear evento» (US-02): abre el formulario directamente
if(useRoute().query.nuevo)openForm();
</script>
<style scoped>
.management-actions{flex-wrap:wrap;justify-content:flex-end;max-width:430px;}
.management-info{min-width:0;overflow-wrap:anywhere;}
@media(max-width:900px){.management-row{flex-wrap:wrap;}.management-actions{width:100%;max-width:none;justify-content:flex-start;}}
</style>
