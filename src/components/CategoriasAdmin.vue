<template>
  <section class="categories-admin q-mt-lg" aria-label="Gestión de categorías">
    <div class="row items-center justify-between q-gutter-md q-mb-lg"><div><h2>Categorías de eventos</h2><p class="muted">Organiza las opciones disponibles al crear y explorar eventos.</p></div><q-btn no-caps color="primary" icon="add" label="Nueva categoría" :disable="state.busy || state.loading || !!state.error" @click="openEditor()" /></div>
    <div class="category-filters q-mb-lg">
      <q-input v-model="query" outlined clearable label="Buscar categoría por nombre" :disable="state.busy"><template #prepend><q-icon name="search" /></template></q-input>
      <q-select v-model="status" outlined label="Estado" :options="[{label:'Todos',value:''},{label:'Activa',value:'Activa'},{label:'Inactiva',value:'Inactiva'}]" emit-value map-options :disable="state.busy" />
      <q-btn flat no-caps label="Limpiar" :disable="state.busy" @click="query = ''; status = ''" />
    </div>
    <q-banner v-if="state.success" rounded class="demo-banner q-mb-md" role="status">{{ state.success }}</q-banner>
    <q-banner v-if="state.actionError && !editor && !target" rounded class="demo-banner q-mb-md" role="alert">{{ state.actionError }}</q-banner>
    <div class="row items-center justify-between q-mb-md"><p class="muted q-mb-none">{{ state.loading || state.error ? '—' : filtered.length }} {{ filtered.length === 1 ? 'categoría' : 'categorías' }}</p><q-btn flat no-caps icon="refresh" label="Actualizar" :disable="state.busy || state.loading" @click="model.load" /></div>
    <div v-if="state.loading" class="empty-state" role="status"><q-spinner color="primary" size="40px" /><p>Cargando categorías…</p></div>
    <div v-else-if="state.error" class="empty-state" role="alert"><h2>No pudimos cargar las categorías</h2><p>{{ state.error }}</p><q-btn color="primary" no-caps label="Reintentar" @click="model.load" /></div>
    <div v-else-if="!filtered.length" class="empty-state"><q-icon name="category" color="secondary" size="48px" /><h2>No hay categorías para mostrar</h2><p class="muted">Prueba con otro nombre o estado.</p></div>
    <q-markup-table v-else flat bordered class="category-table">
      <thead><tr><th class="text-left">Categoría</th><th class="text-left">Descripción</th><th class="text-center">Eventos asociados</th><th class="text-left">Estado</th><th class="text-right">Acciones</th></tr></thead>
      <tbody><tr v-for="item in filtered" :key="item.idCategoria">
        <td class="category-text"><strong>{{ item.nombre }}</strong></td><td class="category-text description">{{ item.descripcion || 'Sin descripción.' }}</td><td class="text-center">{{ item.cantidadEventos }}</td>
        <td><q-badge outline :color="item.estado === 'Activa' ? 'positive' : 'grey'">{{ item.estado }}</q-badge></td>
        <td class="text-right"><div class="category-actions"><q-btn flat no-caps icon="edit" label="Editar" :disable="state.busy" @click="openEditor(item)" /><q-btn v-if="item.estado === 'Activa'" outline no-caps color="negative" label="Desactivar" :disable="state.busy || activeCount <= 1" @click="openStatus(item)"><q-tooltip v-if="activeCount <= 1">Debe existir al menos una categoría activa.</q-tooltip></q-btn><q-btn v-else-if="item.estado === 'Inactiva'" outline no-caps color="positive" label="Reactivar" :disable="state.busy" @click="openStatus(item)" /></div></td>
      </tr></tbody>
    </q-markup-table>
    <p v-if="activeCount === 1 && !state.loading && !state.error" class="muted q-mt-md">La última categoría activa no se puede desactivar.</p>
    <q-dialog :model-value="!!editor" :persistent="state.busy" @update:model-value="value => !value && (editor = null)">
      <q-card v-if="editor" class="category-dialog"><q-form @submit="save">
        <q-card-section><p class="eyebrow">CATEGORÍAS</p><h2>{{ editor.idCategoria ? 'Editar categoría' : 'Nueva categoría' }}</h2><p class="muted">{{ editor.idCategoria ? 'Actualiza el nombre y la descripción.' : 'La nueva categoría se creará activa.' }}</p></q-card-section>
        <q-card-section class="q-gutter-md"><q-input v-model="editor.nombre" outlined label="Nombre obligatorio" maxlength="80" counter :disable="state.busy" /><q-input v-model="editor.descripcion" outlined label="Descripción opcional" type="textarea" maxlength="250" counter :disable="state.busy" /><p v-if="validation" class="muted">{{ validation }}</p><q-banner v-if="state.actionError" class="demo-banner" role="alert">{{ state.actionError }}</q-banner></q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancelar" :disable="state.busy" @click="editor = null" /><q-btn type="submit" color="primary" no-caps label="Guardar categoría" :disable="!!validation" :loading="state.busy" /></q-card-actions>
      </q-form></q-card>
    </q-dialog>
    <q-dialog :model-value="!!target" :persistent="state.busy" @update:model-value="value => !value && (target = null)">
      <q-card v-if="target" class="category-dialog"><q-card-section><p class="eyebrow">CONFIRMAR CAMBIO</p><h2>{{ target.estado === 'Activa' ? 'Desactivar' : 'Reactivar' }} categoría</h2><strong>{{ target.nombre }}</strong><p class="muted q-mt-md">{{ target.cantidadEventos }} eventos asociados.</p><p>{{ target.estado === 'Activa' ? 'Dejará de estar disponible en los selectores de categorías. Los eventos existentes conservarán su categoría. Podrás reactivarla después.' : 'Volverá a estar disponible en los selectores de categorías.' }}</p><q-banner v-if="state.actionError" class="demo-banner" role="alert">{{ state.actionError }}</q-banner></q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancelar" :disable="state.busy" @click="target = null" /><q-btn no-caps :color="target.estado === 'Activa' ? 'negative' : 'positive'" :label="target.estado === 'Activa' ? 'Confirmar desactivación' : 'Confirmar reactivación'" :loading="state.busy" @click="confirmStatus" /></q-card-actions></q-card>
    </q-dialog>
  </section>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { session, canAdminister } from '../state/session.js';
import { createCategoriesState } from '../state/categories.js';
import { categoryError } from '../api/categories.js';
const emit = defineEmits(['busy']);
const model = createCategoriesState(), state = model.state;
const query = ref(''), status = ref(''), editor = ref(null), target = ref(null);
const filtered = computed(() => state.items.filter(item => (!status.value || item.estado === status.value) && item.nombre.toLocaleLowerCase('es').includes((query.value || '').trim().toLocaleLowerCase('es'))));
const activeCount = computed(() => state.items.filter(item => item.estado === 'Activa').length);
const validation = computed(() => editor.value ? categoryError(editor.value) : '');
function openEditor(item) { state.actionError = ''; state.success = ''; editor.value = { idCategoria: item?.idCategoria ?? null, nombre: item?.nombre || '', descripcion: item?.descripcion || '' }; }
function openStatus(item) { state.actionError = ''; state.success = ''; target.value = { ...item }; }
async function save() { if (!editor.value || validation.value || state.busy) return; if (await model.save(editor.value.idCategoria, { ...editor.value })) editor.value = null; }
async function confirmStatus() { if (!target.value || state.busy) return; await model.change(target.value, target.value.estado === 'Activa' ? 'desactivar' : 'reactivar', true); target.value = null; }
watch(() => state.busy, value => emit('busy', value), { flush: 'sync' });
watch(() => [session.value?.token, canAdminister.value], () => { editor.value = null; target.value = null; query.value = ''; status.value = ''; model.reset(); }, { immediate: true });
onBeforeUnmount(() => { model.dispose(); emit('busy', false); });
</script>
<style scoped>
h2 { font-size: 26px; margin: 0 0 10px; }
.category-filters { display: grid; grid-template-columns: 1fr 220px auto; gap: 14px; }
.category-table,.category-dialog { background: #101626; border: 1px solid var(--border); border-radius: 16px; }
.category-table th { color: #a6b5c9; }.category-table td,.category-table th { padding-block: 20px; }
.category-text { white-space: normal; min-width: 150px; max-width: 340px; overflow-wrap: anywhere; }.description { white-space: pre-wrap; }
.category-actions { display: flex; justify-content: flex-end; gap: 8px; }
.category-dialog { width: 560px; max-width: 94vw; padding: 10px; }.category-dialog strong { overflow-wrap: anywhere; }
@media(max-width: 650px) { .category-filters { grid-template-columns: 1fr; } }
</style>
