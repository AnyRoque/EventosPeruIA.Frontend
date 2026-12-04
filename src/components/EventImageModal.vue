<template>
  <q-dialog :model-value="true" persistent>
    <q-card class="detail-dialog">
      <q-card-section class="row items-center justify-between"><h2>Portada del evento</h2><q-btn flat round icon="close" aria-label="Cerrar portada" :disable="busy" @click="$emit('close')" /></q-card-section>
      <q-card-section>
        <p>{{ event.nombre }}</p><p v-if="loading" role="status">Cargando portada…</p>
        <q-banner v-if="error" rounded class="demo-banner q-mb-md" role="alert">{{ error }}</q-banner>
        <q-btn v-if="!loading && !loaded" flat no-caps label="Reintentar" @click="load" />
        <template v-if="loaded">
          <img v-if="image" :src="image" alt="Portada actual del evento" class="event-image-preview" />
          <p v-else class="muted">Este evento todavía no tiene portada.</p>
          <q-form @submit="upload">
            <q-file v-model="file" outlined clearable label="Selecciona JPG o PNG (máximo 2 MB)" accept=".jpg,.jpeg,.png" :disable="busy" :rules="[imageRule]" />
            <q-btn type="submit" no-caps color="primary" label="Guardar portada" :loading="busy" />
            <q-btn v-if="image" flat no-caps color="negative" label="Eliminar portada" :disable="busy" @click="remove" />
          </q-form>
        </template>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
<script setup>
import { onBeforeUnmount, ref } from 'vue';
import { useQuasar } from 'quasar';
import { getEventDetail } from '../api/events.js';
import { uploadEventImage, removeEventImage } from '../api/organizer.js';
import api, { getErrorMessage } from '../api/axios.js';
import { eventImageUrl } from '../utils/eventImages.js';
import { imageRule } from '../utils/organizer.js';
const props = defineProps({event: {type:Object,required:true}});
defineEmits(['close']);
const $q=useQuasar(), file=ref(null), image=ref(null), busy=ref(false), loading=ref(true), loaded=ref(false), error=ref('');
let controller;
async function load(){controller?.abort();const current=controller=new AbortController();loading.value=true;error.value='';try{const detail=await getEventDetail(props.event.idEvento,current.signal);if(!current.signal.aborted){image.value=detail.imagen;loaded.value=true;}}catch(err){if(!current.signal.aborted)error.value=getErrorMessage(err);}finally{if(!current.signal.aborted)loading.value=false;}}
async function upload(){if(busy.value)return;busy.value=true;error.value='';try{const result=await uploadEventImage(props.event.idEvento,file.value);image.value=eventImageUrl(result.datos,api.defaults.baseURL);file.value=null;$q.notify({type:'positive',message:result.mensaje||'Portada guardada.'});}catch(err){error.value=getErrorMessage(err);}finally{busy.value=false;}}
function remove(){ $q.dialog({title:'Eliminar portada',message:'¿Deseas quitar la imagen actual de este evento?',cancel:{label:'Volver'},ok:{label:'Eliminar',color:'negative'},persistent:true}).onOk(async()=>{if(busy.value)return;busy.value=true;error.value='';try{await removeEventImage(props.event.idEvento);image.value=null;$q.notify({type:'positive',message:'Portada eliminada.'});}catch(err){error.value=getErrorMessage(err);}finally{busy.value=false;}});}
onBeforeUnmount(()=>controller?.abort());load();
</script>
<style scoped>.event-image-preview{width:100%;max-height:240px;object-fit:cover;border-radius:12px;margin-bottom:16px;}</style>
