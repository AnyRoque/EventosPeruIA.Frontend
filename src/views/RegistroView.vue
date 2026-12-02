<template>
  <main class="register-layout">
    <q-btn
      flat
      no-caps
      icon="arrow_back"
      label="Volver al inicio de sesión"
      to="/login"
      class="register-back"
    />
    <section class="register-card">
      <div class="register-heading">
        <BrandLogo compact />
        <h1>Crear cuenta</h1>
        <p class="muted">Únete a EventosPeruIA</p>
      </div>
      <div v-if="complete">
        <q-banner rounded class="success-banner q-mb-lg" role="status">
          ¡Cuenta creada correctamente, {{ form.nombre }}! Ya puedes iniciar
          sesión con {{ form.correo }}.
        </q-banner>
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="full-width primary-action"
          label="Ir a iniciar sesión"
          to="/login"
        />
      </div>
      <template v-else>
        <q-banner
          v-if="errorMessage"
          rounded
          class="error-banner q-mb-lg"
          role="alert"
        >
          {{ errorMessage }}
          <ul v-if="Object.keys(serverErrors).length" class="q-mb-none q-pl-md">
            <li v-for="(message, key) in serverErrors" :key="key">
              {{ message }}
            </li>
          </ul>
        </q-banner>
        <q-form @submit="submit" class="form-stack" :aria-busy="loading">
          <div class="form-grid">
            <q-input
              v-model.trim="form.nombre"
              label="Nombre *"
              outlined
              autocomplete="given-name"
              maxlength="50"
              :rules="[nameRule]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('nombre')"
            />
            <q-input
              v-model.trim="form.apellido"
              label="Apellido *"
              outlined
              autocomplete="family-name"
              maxlength="50"
              :rules="[nameRule]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('apellido')"
            />
          </div>
          <q-input
            v-model.trim="form.correo"
            label="Correo electrónico *"
            type="email"
            outlined
            autocomplete="email"
            maxlength="100"
            :rules="[emailRule]"
            lazy-rules
            hide-bottom-space
            :disable="loading"
            v-bind="field('correo')"
          />
          <div class="form-grid">
            <q-input
              v-model="form.celular"
              label="Celular *"
              outlined
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              maxlength="9"
              placeholder="987654321"
              :rules="[phoneRule]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('celular')"
            />
            <q-input
              v-model="form.fechaNacimiento"
              label="Fecha de nacimiento *"
              outlined
              type="date"
              stack-label
              autocomplete="bday"
              :rules="[(v) => adultRule(v)]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('fechanacimiento')"
            />
          </div>
          <div class="form-grid">
            <q-select
              v-model="form.departamento"
              label="Departamento *"
              outlined
              :options="departments"
              :rules="[locationRule]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('departamento')"
            />
            <q-input
              v-model.trim="form.distrito"
              label="Distrito *"
              outlined
              autocomplete="address-level3"
              maxlength="50"
              :rules="[locationRule]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('distrito')"
            />
          </div>
          <div class="form-grid">
            <q-input
              v-model="form.password"
              label="Contraseña *"
              :type="showPassword ? 'text' : 'password'"
              outlined
              autocomplete="new-password"
              :rules="[passwordRule]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('password')"
            >
              <template #append
                ><q-btn
                  flat
                  round
                  dense
                  :icon="showPassword ? 'visibility_off' : 'visibility'"
                  aria-label="Mostrar u ocultar contraseña"
                  :disable="loading"
                  @click="showPassword = !showPassword"
              /></template>
            </q-input>
            <q-input
              v-model="form.confirmarPassword"
              label="Confirmar contraseña *"
              type="password"
              outlined
              autocomplete="new-password"
              :rules="[
                (v) =>
                  (!!v && v === form.password) ||
                  'Las contraseñas deben coincidir.',
              ]"
              lazy-rules
              hide-bottom-space
              :disable="loading"
              v-bind="field('confirmarpassword')"
            />
          </div>
          <fieldset class="role-picker" :disabled="loading">
            <legend>¿Qué deseas hacer?</legend>
            <div class="row q-col-gutter-sm">
              <div
                v-for="role in profiles"
                :key="role.value"
                class="col-12 col-sm-4"
              >
                <q-btn
                  class="full-width"
                  outline
                  no-caps
                  :class="{ selected: form.perfil === role.value }"
                  :aria-pressed="form.perfil === role.value"
                  :disable="loading"
                  @click="form.perfil = role.value"
                  ><span
                    ><q-icon :name="role.icon" size="28px" /><strong>{{
                      role.label
                    }}</strong></span
                  ></q-btn
                >
              </div>
            </div>
          </fieldset>
          <q-input
            v-if="form.perfil !== 'Comprar'"
            v-model.trim="form.nombreOrganizador"
            label="Nombre del organizador *"
            outlined
            maxlength="80"
            :rules="[organizerRule]"
            lazy-rules
            hide-bottom-space
            :disable="loading"
            v-bind="field('nombreorganizador')"
          />
          <div>
            <q-checkbox
              v-model="form.aceptaTerminos"
              label="Acepto los términos y condiciones *"
              :disable="loading"
            />
            <p v-if="termsError" class="text-negative q-mt-xs" role="alert">
              {{ termsError }}
            </p>
          </div>
          <q-btn
            unelevated
            color="primary"
            no-caps
            class="primary-action"
            type="submit"
            label="Crear cuenta"
            :loading="loading"
          />
        </q-form>
        <p class="auth-link">
          ¿Ya tienes una cuenta?
          <router-link to="/login">Inicia sesión</router-link>
        </p>
      </template>
    </section>
  </main>
</template>
<script setup>
import { reactive, ref, watch } from "vue";
import BrandLogo from "../components/BrandLogo.vue";
import { registerAccount } from "../api/auth.js";
import { getErrorMessage, getFieldErrors } from "../api/axios.js";
import {
  departments,
  nameRule,
  emailRule,
  phoneRule,
  passwordRule,
  adultRule,
  locationRule,
  organizerRule,
  registrationPayload,
} from "../utils/registration.js";
const form = reactive({
  nombre: "",
  apellido: "",
  correo: "",
  celular: "",
  fechaNacimiento: "",
  departamento: "",
  distrito: "",
  password: "",
  confirmarPassword: "",
  perfil: "Comprar",
  nombreOrganizador: "",
  aceptaTerminos: false,
});
const profiles = [
  { label: "Asistente", value: "Comprar", icon: "confirmation_number" },
  { label: "Organizador", value: "Publicar", icon: "festival" },
  { label: "Ambos", value: "Ambas", icon: "groups" },
];
const showPassword = ref(false);
const complete = ref(false);
const loading = ref(false);
const errorMessage = ref("");
const serverErrors = ref({});
const termsError = ref("");
function field(key) {
  return {
    error: !!serverErrors.value[key],
    errorMessage: serverErrors.value[key],
  };
}
watch(
  () => form.aceptaTerminos,
  (accepted) => {
    if (accepted) termsError.value = "";
  },
);
watch(
  form,
  () => {
    if (!loading.value) {
      serverErrors.value = {};
      errorMessage.value = "";
    }
  },
  { deep: true },
);
async function submit() {
  if (loading.value) return;
  if (!form.aceptaTerminos) {
    termsError.value = "Debes aceptar los términos y condiciones.";
    return;
  }
  errorMessage.value = "";
  serverErrors.value = {};
  loading.value = true;
  try {
    await registerAccount(registrationPayload(form));
    complete.value = true;
    form.password = "";
    form.confirmarPassword = "";
  } catch (error) {
    errorMessage.value = getErrorMessage(error);
    serverErrors.value = getFieldErrors(error);
  } finally {
    loading.value = false;
  }
}
</script>
