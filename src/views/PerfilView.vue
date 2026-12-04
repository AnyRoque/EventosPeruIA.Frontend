<template>
  <q-page class="page-content">
    <div class="section-heading">
      <div><p class="eyebrow">TU CUENTA</p><h1>Mi perfil</h1><p class="muted">Tus datos y el tipo de cuenta.</p></div>
    </div>

    <div v-if="loading" class="empty-state" role="status"><q-spinner color="primary" size="42px" /><p>Cargando perfil…</p></div>
    <div v-else-if="error" class="empty-state" role="alert"><h2>No pudimos cargar tu perfil</h2><p class="muted">{{ error }}</p><q-btn color="primary" no-caps label="Reintentar" @click="load" /></div>

    <div v-else class="row q-col-gutter-lg">
      <div class="col-12 col-md-6">
        <q-card flat bordered class="perfil-card">
          <q-card-section class="row items-center no-wrap">
            <q-avatar size="56px" class="avatar-gradient">{{ initials }}</q-avatar>
            <div class="q-ml-md">
              <h2 class="q-my-none">{{ profile.nombre }} {{ profile.apellido }}</h2>
              <div class="q-mt-xs"><q-badge v-for="r in profile.roles" :key="r" outline color="secondary" class="q-mr-xs">{{ r }}</q-badge></div>
            </div>
          </q-card-section>
          <q-separator />
          <q-list>
            <q-item><q-item-section avatar><q-icon name="mail" /></q-item-section><q-item-section>{{ profile.correo }}</q-item-section></q-item>
            <q-item><q-item-section avatar><q-icon name="phone" /></q-item-section><q-item-section>{{ profile.celular }}</q-item-section></q-item>
            <q-item><q-item-section avatar><q-icon name="place" /></q-item-section><q-item-section>{{ profile.distrito }}, {{ profile.departamento }}</q-item-section></q-item>
            <q-item v-if="profile.nombreOrganizador"><q-item-section avatar><q-icon name="storefront" /></q-item-section><q-item-section>{{ profile.nombreOrganizador }}</q-item-section></q-item>
          </q-list>
          <q-card-actions>
            <q-btn flat no-caps color="secondary" icon="interests" label="Editar mis intereses" to="/recomendados" />
          </q-card-actions>
        </q-card>
      </div>

      <!-- US-01: «Quiero publicar eventos» -->
      <div v-if="!isOrganizer" class="col-12 col-md-6">
        <q-card flat bordered class="perfil-card">
          <q-card-section>
            <h2 class="q-mt-none">Quiero publicar eventos</h2>
            <p class="muted">Activa el perfil de organizador en esta misma cuenta. El nombre se mostrará en tus eventos.</p>
            <q-form class="form-stack" @submit="activate">
              <q-input v-model="organizerName" outlined label="Nombre del organizador" maxlength="80" counter :disable="busy"
                :rules="[v => (v?.trim().length ?? 0) >= 3 || 'Ingresa entre 3 y 80 caracteres.']" />
              <q-banner v-if="activateError" class="demo-banner" role="alert">{{ activateError }}</q-banner>
              <q-btn type="submit" unelevated no-caps color="primary" icon="storefront" label="Activar perfil de organizador" :loading="busy" />
            </q-form>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { useQuasar } from 'quasar';
import { getProfile, activateOrganizer } from '../api/auth.js';
import { getErrorMessage } from '../api/axios.js';

const $q = useQuasar();
const profile = ref(null), loading = ref(true), error = ref('');
const organizerName = ref(''), busy = ref(false), activateError = ref('');
const isOrganizer = computed(() => profile.value?.roles?.includes('Organizador') || profile.value?.roles?.includes('Administrador'));
const initials = computed(() => (profile.value?.nombre?.[0] || '') + (profile.value?.apellido?.[0] || ''));
let controller;

async function load() {
  controller?.abort(); const current = controller = new AbortController();
  loading.value = true; error.value = '';
  try { const datos = await getProfile(current.signal); if (!current.signal.aborted) profile.value = datos; }
  catch (err) { if (!current.signal.aborted) error.value = getErrorMessage(err); }
  finally { if (!current.signal.aborted) loading.value = false; }
}

async function activate() {
  if (busy.value) return;
  busy.value = true; activateError.value = '';
  try {
    const mensaje = await activateOrganizer(organizerName.value.trim());
    $q.notify({ type: 'positive', message: mensaje || 'Perfil de organizador activado.' });
    await load();
  } catch (err) { activateError.value = getErrorMessage(err); }
  finally { busy.value = false; }
}

onBeforeUnmount(() => controller?.abort());
load();
</script>

<style scoped>
.perfil-card { border-radius: 16px; }
</style>
