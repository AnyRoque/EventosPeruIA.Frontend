<template>
  <router-view v-if="route.meta.authLayout" />
  <q-layout v-else view="hHh lpR fFf">
    <q-header class="app-header">
      <q-toolbar class="main-toolbar">
        <BrandLogo />
        <nav class="desktop-nav" aria-label="Navegación principal">
          <q-btn
            v-for="item in links"
            :key="item.to"
            flat
            no-caps
            :label="item.label"
            :to="item.to"
            :class="{ 'nav-active': route.path === item.to }"
          />
        </nav>
        <div class="header-actions">
          <q-btn
            flat
            round
            icon="notifications_none"
            to="/notificaciones"
            aria-label="Ver notificaciones"
            ><q-badge v-if="session && unreadCount > 0" floating color="negative">{{
              unreadCount
            }}</q-badge></q-btn
          >
          <div v-if="session" class="profile-chip">
            <q-avatar size="35px" class="avatar-gradient">{{
              initials
            }}</q-avatar>
            <div>
              <strong
                >{{ session.nombre }}
                {{ session.apellido?.slice(0, 1) }}.</strong
              ><small>{{
                canOrganize ? "Organizador" : session.roles?.[0] || "Usuario"
              }}</small>
            </div>
          </div>
          <q-btn
            v-if="session"
            flat
            no-caps
            icon="logout"
            label="Salir"
            class="logout-btn"
            @click="logout"
          />
          <q-btn
            v-else
            unelevated
            no-caps
            color="primary"
            label="Ingresar"
            to="/login"
          />
        </div>
      </q-toolbar>
      <nav class="mobile-nav" aria-label="Navegación móvil">
        <q-btn
          v-for="item in links"
          :key="item.to"
          flat
          no-caps
          :label="item.label"
          :to="item.to"
          :class="{ 'nav-active': route.path === item.to }"
        />
      </nav>
    </q-header>
    <q-page-container
      ><q-banner
        v-if="['denegado', 'admin'].includes(route.query.acceso)"
        class="demo-banner"
        role="alert"
        >{{ route.query.acceso === 'admin' ? 'Esta sección requiere una cuenta de administrador.' : 'Esta sección requiere una cuenta de organizador.' }}</q-banner
      ><router-view
    /></q-page-container>
    <PeruIAChat />
    <footer class="site-footer">
      <BrandLogo /><span>Hecho para vivir el Perú.</span>
    </footer>
  </q-layout>
</template>
<script setup>
import { computed, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import BrandLogo from "./components/BrandLogo.vue";
import PeruIAChat from "./components/peruia/PeruIAChat.vue";
import { session, clearSession, canOrganize, canAdminister } from "./state/session.js";
import { unreadCount, startNotificationPolling } from "./state/notifications.js";
const stopNotifications = startNotificationPolling();
onBeforeUnmount(stopNotifications);
const route = useRoute();
const router = useRouter();
const links = computed(() => [
  { to: "/inicio", label: "Inicio" },
  { to: "/explorar", label: "Explorar" },
  { to: "/recomendados", label: "Recomendados" },
  ...(session.value ? [{ to: "/mis-entradas", label: "Mis entradas" }] : []),
  ...(canOrganize.value ? [{ to: "/mis-eventos", label: "Mis eventos" }] : []),
  ...(canAdminister.value ? [{ to: "/administracion", label: "Administración" }] : []),
]);
const initials = computed(
  () =>
    (session.value?.nombre?.[0] || "") + (session.value?.apellido?.[0] || ""),
);
function logout() {
  clearSession();
  router.push("/login");
}
</script>
