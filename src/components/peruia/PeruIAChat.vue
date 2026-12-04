<template>
  <!-- Botón flotante -->
  <q-page-sticky position="bottom-right" :offset="[18, 18]" style="z-index: 2000">
    <q-btn
      v-if="!abierto"
      round
      size="lg"
      color="primary"
      icon="auto_awesome"
      aria-label="Abrir chat PeruIA"
      class="peruia-launcher"
      @click="abierto = true"
    >
      <q-tooltip>Pregúntale a PeruIA</q-tooltip>
    </q-btn>
  </q-page-sticky>

  <q-dialog v-model="abierto" position="right" :maximized="$q.screen.lt.sm" seamless>
    <q-card class="chat column no-wrap" role="region" aria-label="Chat PeruIA">
      <q-card-section class="row items-center peruia-header text-white q-py-sm">
        <q-avatar color="primary" text-color="white" icon="auto_awesome" size="36px" />
        <div class="q-ml-sm">
          <div class="text-weight-bold">PeruIA</div>
          <div class="text-caption" style="opacity: 0.8">Te ayuda a encontrar eventos</div>
        </div>
        <q-space />
        <q-btn flat round dense icon="delete_sweep" aria-label="Nueva conversación" @click="reiniciar"
          ><q-tooltip>Nueva conversación</q-tooltip></q-btn
        >
        <q-btn flat round dense icon="close" aria-label="Cerrar chat" @click="abierto = false" />
      </q-card-section>

      <q-scroll-area ref="scroll" class="col q-pa-md">
        <div v-for="(m, i) in mensajes" :key="i" class="q-mb-md">
          <q-chat-message
            :text="[m.texto]"
            :sent="m.rol === 'usuario'"
            :bg-color="m.rol === 'usuario' ? 'primary' : 'blue-grey-10'"
            text-color="white"
            text-html
          />
          <q-btn v-if="m.buscador" flat no-caps color="secondary" label="Explorar eventos" @click="verBuscador" />
          <!-- Eventos reales que recomienda PeruIA -->
          <div v-if="m.eventos?.length" class="q-gutter-sm">
            <q-card
              v-for="e in m.eventos"
              :key="e.idEvento"
              flat
              bordered
              class="cursor-pointer evento-ia"
              role="link" tabindex="0" :aria-label="`Ver evento ${e.nombre}`"
              @keydown.enter.prevent="verEvento(e.idEvento)"
              @click="verEvento(e.idEvento)"
            >
              <q-card-section class="q-py-sm">
                <div class="text-weight-bold">{{ e.nombre }}</div>
                <div class="text-caption muted">
                  {{ e.categoria }} · {{ fechaCorta(e.fechaHoraInicio) }}
                  {{ hora(e.fechaHoraInicio) }} · {{ e.lugar }}
                </div>
                <div class="row items-center justify-between q-mt-xs">
                  <span class="text-weight-bold text-primary">{{ e.precioTexto }}</span>
                  <span class="text-caption">{{ e.cuposDisponibles }} cupos</span>
                </div>
                <div v-if="e.motivo" class="text-caption text-secondary q-mt-xs">
                  <q-icon name="auto_awesome" size="14px" /> {{ e.motivo }}
                </div>
              </q-card-section>
            </q-card>
          </div>
        </div>
        <q-chat-message v-if="enviando" bg-color="blue-grey-10" role="status" aria-label="PeruIA está respondiendo">
          <span class="row items-center no-wrap">Escribiendo... <q-spinner-dots size="1.6rem" class="q-ml-sm" /></span>
        </q-chat-message>
      </q-scroll-area>

      <div v-if="mensajes.length <= 1" class="q-px-md q-pb-sm q-gutter-xs">
        <q-chip
          v-for="s in sugerencias"
          :key="s"
          clickable
          :disable="enviando"
          outline
          color="primary"
          @click="enviar(s)"
          >{{ s }}</q-chip
        >
      </div>

      <q-form class="row items-center q-pa-sm no-wrap" @submit="enviar()">
        <q-input
          v-model="texto"
          class="col"
          dense
          outlined
          maxlength="500"
          aria-label="Mensaje para PeruIA"
          placeholder="Ej: algo de música este fin de semana en Lima"
          :disable="enviando"
        />
        <q-btn
          type="submit"
          round
          flat
          color="primary"
          icon="send"
          aria-label="Enviar mensaje"
          :disable="!texto.trim() || enviando"
        />
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { conversar } from '../../api/peruia.js'
import { getErrorMessage } from '../../api/axios.js'
import { session } from '../../state/session.js'

const $q = useQuasar()
const router = useRouter()
const bienvenida = {
  rol: 'asistente',
  texto: '¡Hola! Soy <b>PeruIA</b>. Cuéntame qué te gustaría hacer y te recomiendo eventos reales de la plataforma.',
}
const sugerencias = ['Conciertos en Lima', 'Algo gratis este mes', 'Talleres para principiantes']
const abierto = ref(false)
const texto = ref('')
const enviando = ref(false)
const mensajes = ref([bienvenida])
const scroll = ref(null)
let solicitud, version = 0, desmontado = false

function fechaCorta(valor) {
  const fecha = new Date(valor)
  return Number.isFinite(fecha.getTime()) ? fecha.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : 'Fecha no disponible'
}
function hora(valor) {
  const fecha = new Date(valor)
  return Number.isFinite(fecha.getTime()) ? fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : ''
}
function escapar(t) {
  return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}
async function bajar() {
  await nextTick()
  if (!desmontado) scroll.value?.setScrollPercentage('vertical', 1, 200)
}
async function enviar(pregunta) {
  if (enviando.value || desmontado) return
  const mensaje = (typeof pregunta === 'string' ? pregunta : texto.value).trim()
  if (!mensaje || mensaje.length > 500) return
  texto.value = ''
  const historial = mensajes.value.slice(1).filter(m => !m.error).slice(-10)
    .map(m => ({ rol: m.rol, texto: m.textoPlano }))
  mensajes.value.push({ rol: 'usuario', texto: escapar(mensaje), textoPlano: mensaje })
  enviando.value = true
  solicitud = new AbortController()
  const actual = ++version
  bajar()
  try {
    const r = await conversar(mensaje, historial, solicitud.signal)
    if (desmontado || actual !== version) return
    mensajes.value.push({
      rol: 'asistente', texto: escapar(r.respuesta).replace(/\n/g, '<br>'),
      textoPlano: r.respuesta, eventos: r.eventos,
      buscador: r.disponible === false, error: r.disponible === false,
    })
  } catch (e) {
    if (desmontado || actual !== version) return
    mensajes.value.push({ rol: 'asistente', texto: escapar(getErrorMessage(e)), error: true, buscador: true })
  } finally {
    if (!desmontado && actual === version) { enviando.value = false; solicitud = null; bajar() }
  }
}
function reiniciar() {
  ++version
  solicitud?.abort()
  solicitud = null
  mensajes.value = [bienvenida]
  texto.value = ''
  enviando.value = false
}
function verEvento(id) {
  abierto.value = false
  router.push({ path: '/explorar', query: { evento: id } })
}
function verBuscador() {
  abierto.value = false
  router.push('/explorar')
}
watch(() => session.value?.token, reiniciar, { flush: 'sync' })
onBeforeUnmount(() => { desmontado = true; reiniciar() })

</script>
<style scoped>
.chat { width: 380px; max-width: 100vw; height: 600px; max-height: 85dvh; background: var(--surface); border: 1px solid var(--border); border-radius: 20px 0 0 20px; }
.peruia-header, .peruia-launcher { background: linear-gradient(135deg, #8338ec, #149fca) !important; }
.peruia-launcher { box-shadow: 0 8px 28px #8338ec44; }
.evento-ia { border-radius: 10px; background: #0c1323; border-color: var(--border); }
.evento-ia:hover, .evento-ia:focus-visible { border-color: var(--q-secondary); outline: none; }
.chat :deep(.q-message-text-content) { overflow-wrap: anywhere; }
.chat :deep(.q-message-text-content a) { color: inherit; }
@media(max-width:599px) { .chat { width:100vw; height:100dvh; max-height:100dvh; border-radius:0; } }
</style>
