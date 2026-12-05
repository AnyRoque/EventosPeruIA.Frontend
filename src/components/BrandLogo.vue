<template>
  <router-link
    to="/inicio"
    class="brand"
    aria-label="EventosPeruIA, ir al inicio"
  >
    <img
      src="/images/logo-icono.png"
      alt=""
      class="brand-logo-img"
      :class="{ 'brand-logo-img--compact': compact }"
    />
    <span v-if="!compact" class="brand-text">
      <span class="t-eventos">Eventos</span><span class="t-peru">Peru</span><span class="t-ia">IA</span>
    </span>
  </router-link>
</template>
<script setup>
defineProps({ compact: Boolean });
</script>
