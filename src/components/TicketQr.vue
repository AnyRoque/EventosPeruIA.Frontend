<template>
  <div class="ticket-qr">
    <img v-if="image" :src="image" width="220" height="220" alt="Código QR de tu entrada" />
    <p v-else-if="error" role="alert">No se pudo generar el QR. Descarga el PDF.</p>
    <q-spinner v-else color="primary" size="32px" aria-label="Generando QR" />
  </div>
</template>
<script setup>
import { ref, watch } from 'vue';
import QRCode from 'qrcode';
const props = defineProps({ code: { type: String, required: true } });
const image = ref(''), error = ref(false);
watch(() => props.code, async (code, _, onCleanup) => {
  let stale = false; onCleanup(() => { stale = true; }); image.value = ''; error.value = false;
  try {
    const result = await QRCode.toDataURL(code, { width: 220, margin: 4, errorCorrectionLevel: 'M' });
    if (!stale) image.value = result;
  } catch { if (!stale) error.value = true; }
}, { immediate: true });
</script>
<style scoped>
.ticket-qr { min-height: 220px; display: grid; place-items: center; }
img { background: white; border-radius: 12px; max-width: 100%; height: auto; }
</style>
