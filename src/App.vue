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
          <!-- US-02: opciones según el rol -->
          <q-btn-dropdown
            v-for="grupo in grupos"
            :key="grupo.titulo"
            flat
            no-caps
            :label="grupo.titulo"
          >
            <q-list style="min-width: 210px">
              <q-item v-for="item in grupo.items" :key="item.label" v-close-popup clickable :to="item.to">
                <q-item-section avatar><q-icon :name="item.icon" color="secondary" /></q-item-section>
                <q-item-section>{{ item.label }}</q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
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
          <router-link v-if="session" to="/perfil" class="profile-chip" title="Mi perfil">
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
          </router-link>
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
          v-for="item in linksMovil"
          :key="item.label"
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
        >No tienes permiso para acceder a esta sección.</q-banner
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
  { to: "/explorar", label: "Buscar eventos" },
  ...(session.value
    ? [
        { to: "/recomendados", label: "Recomendados" },
        { to: "/mis-entradas", label: "Mis entradas" },
        { to: "/notificaciones", label: "Notificaciones" },
      ]
    : []),
]);
// US-02: menú del organizador y del administrador
const grupos = computed(() => [
  ...(canOrganize.value
    ? [{
        titulo: "Organizador",
        items: [
          { to: "/mis-eventos", label: "Mis eventos", icon: "event_note" },
          { to: { path: "/mis-eventos", query: { nuevo: "1" } }, label: "Crear evento", icon: "add_circle" },
          { to: "/check-in", label: "Check-in", icon: "qr_code_scanner" },
          { to: "/reportes", label: "Reportes", icon: "bar_chart" },
        ],
      }]
    : []),
  ...(canAdminister.value
    ? [{
        titulo: "Administración",
        items: [
          { to: "/administracion", label: "Moderación", icon: "gavel" },
          { to: { path: "/administracion", query: { tab: "categorias" } }, label: "Categorías", icon: "category" },
        ],
      }]
    : []),
]);
// En celular todas las opciones van en la barra deslizable
const linksMovil = computed(() => [...links.value, ...grupos.value.flatMap((g) => g.items), ...(session.value ? [{ to: "/perfil", label: "Mi perfil" }] : [])]);
const initials = computed(
  () =>
    (session.value?.nombre?.[0] || "") + (session.value?.apellido?.[0] || ""),
);
function logout() {
  clearSession();
  router.push("/login");
}
</script>
