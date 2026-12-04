import { createRouter, createWebHashHistory } from "vue-router";
import {
  session,
  isSessionActive,
  expireSession,
  canOrganize,
  canAdminister,
} from "./state/session.js";
import { verifySession } from "./api/auth.js";
import LoginView from "./views/LoginView.vue";
import RegistroView from "./views/RegistroView.vue";
import InicioView from "./views/InicioView.vue";
import ExplorarView from "./views/ExplorarView.vue";
import NotificacionesView from "./views/NotificacionesView.vue";
import EventosOrganizadorView from "./views/EventosOrganizadorView.vue";
import CompraView from "./views/CompraView.vue";
import MisEntradasView from "./views/MisEntradasView.vue";
import RecomendadosView from "./views/RecomendadosView.vue";
import AdministracionView from "./views/AdministracionView.vue";
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", redirect: "/inicio" },
    {
      path: "/login",
      component: LoginView,
      meta: { authLayout: true, title: "Iniciar sesión" },
    },
    {
      path: "/registro",
      component: RegistroView,
      meta: { authLayout: true, title: "Crear cuenta" },
    },
    { path: "/inicio", component: InicioView, meta: { title: "Inicio" } },
    {
      path: "/explorar",
      component: ExplorarView,
      meta: { title: "Explorar eventos" },
    },
    {
      path: "/notificaciones",
      component: NotificacionesView,
      meta: { title: "Notificaciones", requiresAuth: true },
    },
    {
      path: "/mis-eventos",
      component: EventosOrganizadorView,
      meta: { title: "Mis eventos", requiresAuth: true, organizer: true },
    },
    { path: "/reportes", component: () => import("./views/ReportesView.vue"), meta: { title: "Reportes de ventas", requiresAuth: true, organizer: true } },
    { path: "/check-in", component: () => import("./views/CheckInView.vue"), meta: { title: "Control de ingreso", requiresAuth: true, organizer: true } },
    { path: "/compra/:id", component: CompraView, meta: { title: "Comprar entradas", requiresAuth: true } },
    { path: "/mis-entradas", component: MisEntradasView, meta: { title: "Mis entradas", requiresAuth: true } },
    { path: "/recomendados", component: RecomendadosView, meta: { title: "Recomendados", requiresAuth: true } },
    { path: "/perfil", component: () => import("./views/PerfilView.vue"), meta: { title: "Mi perfil", requiresAuth: true } },
    { path: "/administracion", component: AdministracionView, meta: { title: "Administración", requiresAuth: true, admin: true } },
    { path: "/:pathMatch(.*)*", redirect: "/inicio" },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
router.beforeEach(async (to) => {
  if (session.value && !isSessionActive()) expireSession();
  if (session.value && !to.meta.authLayout) {
    try {
      await verifySession();
    } catch {
      if (to.meta.requiresAuth)
        return {
          path: "/login",
          query: {
            motivo: session.value ? "conexion" : "vencida",
            redirect: to.fullPath,
          },
        };
    }
  }
  if (to.meta.requiresAuth && !isSessionActive()) {
    return {
      path: "/login",
      query: { motivo: "ingresa", redirect: to.fullPath },
    };
  }
  if (to.meta.organizer && !canOrganize.value)
    return { path: "/inicio", query: { acceso: "denegado" } };
  if (to.meta.admin && !canAdminister.value)
    return { path: "/inicio", query: { acceso: "admin" } };
});
window.addEventListener("eventos:session-expired", () => {
  const current = router.currentRoute.value;
  if (!current.meta.authLayout)
    router.replace({
      path: "/login",
      query: { motivo: "vencida", redirect: current.fullPath },
    });
});
router.afterEach((to) => {
  document.title = to.meta.title + " · EventosPeruIA";
});
export default router;
