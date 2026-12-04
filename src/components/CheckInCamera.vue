<template>
  <div class="camera-reader">
    <q-btn v-if="supported && !running" outline no-caps icon="photo_camera" label="Leer QR con cámara" :disable="disabled" @click="start" />
    <p v-if="supported && !running" class="muted">Al detectar un QR se registrará automáticamente el ingreso si la entrada es válida. La cámara se detendrá después de cada lectura.</p>
    <p v-if="!supported" class="muted">Puedes pegar el código o usar un lector QR que lo escriba en el campo.</p>
    <template v-if="running"><video ref="video" muted playsinline aria-label="Vista de cámara para leer QR" /><q-btn flat no-caps icon="stop" label="Detener cámara" @click="stop" /><p class="muted">Apunta al QR: se validará automáticamente. La cámara se detendrá al leerlo; revisa el resultado antes de continuar.</p></template>
    <p v-if="error" class="text-warning" role="alert">{{ error }}</p>
  </div>
</template>
<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
const props = defineProps({ disabled: Boolean });
const emit = defineEmits(['code']);
const supported = ref(false), running = ref(false), video = ref(null), error = ref('');
let stream, timer, generation = 0, disposed = false;
function stop() { ++generation; clearTimeout(timer); stream?.getTracks().forEach(track => track.stop()); stream = null; if (video.value) video.value.srcObject = null; running.value = false; }
async function start() {
  if (props.disabled || running.value || !supported.value) return;
  error.value = ''; running.value = true; const version = ++generation;
  try {
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (disposed || version !== generation || props.disabled) { media.getTracks().forEach(track => track.stop()); return; }
    stream = media; await nextTick();
    if (disposed || version !== generation || !video.value) return;
    video.value.srcObject = media; await video.value.play();
    async function scan() {
      if (disposed || version !== generation || props.disabled || !video.value) return;
      try {
        const codes = video.value.readyState >= 2 ? await detector.detect(video.value) : [];
        if (disposed || version !== generation) return;
        if (codes[0]?.rawValue) { const code = codes[0].rawValue; stop(); emit('code', code); return; }
        timer = setTimeout(scan, 250);
      } catch { if (version === generation) { stop(); error.value = 'No se pudo leer la cámara. Pega el código de la entrada.'; } }
    }
    await scan();
  } catch { if (version === generation) { stop(); error.value = 'No se pudo abrir la cámara. Revisa el permiso o pega el código de la entrada.'; } }
}
onMounted(async () => {
  try { if (window.isSecureContext && window.BarcodeDetector && navigator.mediaDevices?.getUserMedia) supported.value = (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code'); } catch { supported.value = false; }
});
watch(() => props.disabled, value => { if (value) stop(); });
onBeforeUnmount(() => { disposed = true; stop(); });
</script>
<style scoped>
.camera-reader { margin-top: 20px; }.camera-reader video { display: block; width: 100%; max-height: 300px; background: #050812; border-radius: 14px; object-fit: cover; }.camera-reader p { line-height: 1.6; margin-bottom: 0; }
</style>
