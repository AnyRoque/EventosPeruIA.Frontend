<template>
  <q-page class="page-content reportes-page">
    <div class="section-heading page-heading">
      <div>
        <p class="eyebrow">PANEL DEL ORGANIZADOR</p>
        <h1>Reportes de ventas</h1>
        <p class="muted">Revisa cuánto vendiste y descarga el reporte en Excel o PDF.</p>
      </div>
      <q-btn flat no-caps icon="arrow_back" label="Mis eventos" to="/mis-eventos" />
    </div>

    <!-- Filtros: evento y rango de fechas -->
    <q-card flat bordered class="reporte-card q-mb-lg">
      <q-card-section>
        <q-form class="reporte-filtros" @submit="cargar">
          <q-select v-model="filtro.idEvento" :options="eventos" option-value="idEvento" option-label="nombre" emit-value map-options clearable outlined dense label="Todos mis eventos" />
          <q-input v-model="filtro.desde" type="date" outlined dense stack-label label="Desde" />
          <q-input v-model="filtro.hasta" type="date" outlined dense stack-label label="Hasta" :rules="[fechasValidas]" lazy-rules />
          <q-btn type="submit" unelevated no-caps color="primary" icon="filter_alt" label="Aplicar" :loading="cargando" />
        </q-form>
        <div class="row q-gutter-sm justify-end q-mt-sm">
          <q-btn outline no-caps color="secondary" icon="grid_on" label="Exportar a Excel" :disable="!reporte?.hayVentas || !!exportando" :loading="exportando === 'excel'" @click="exportar('excel')" />
          <q-btn outline no-caps color="primary" icon="picture_as_pdf" label="Exportar a PDF" :disable="!reporte?.hayVentas || !!exportando" :loading="exportando === 'pdf'" @click="exportar('pdf')" />
        </div>
      </q-card-section>
    </q-card>

    <div v-if="cargando" class="empty-state" role="status"><q-spinner color="primary" size="40px" /><p>Cargando reporte…</p></div>
    <div v-else-if="error" class="empty-state" role="alert"><h2>No pudimos cargar el reporte</h2><p>{{ error }}</p><q-btn no-caps color="primary" label="Reintentar" @click="cargar" /></div>
    <div v-else-if="reporte && !reporte.hayVentas" class="empty-state">
      <q-icon name="bar_chart" color="secondary" size="50px" />
      <h2>No hay ventas en el periodo seleccionado</h2>
      <p class="muted">Prueba con otro evento o con otras fechas.</p>
    </div>

    <template v-else-if="reporte">
      <!-- Criterio 2: tarjetas de resumen -->
      <div class="reporte-tarjetas q-mb-lg">
        <q-card v-for="t in tarjetas" :key="t.label" flat bordered class="reporte-card">
          <q-card-section>
            <q-icon :name="t.icon" color="primary" size="28px" />
            <div class="reporte-valor">{{ t.valor }}</div>
            <div class="muted">{{ t.label }}</div>
          </q-card-section>
        </q-card>
      </div>

      <!-- Criterio 5: ventas por fecha (gráfico de barras) -->
      <q-card flat bordered class="reporte-card q-mb-lg">
        <q-card-section>
          <h2>Ventas por fecha</h2>
          <div class="barras" role="img" :aria-label="`Ventas por fecha: ${reporte.ventasPorDia.length} días con ventas`">
            <div v-for="d in reporte.ventasPorDia" :key="d.fecha" class="barra">
              <span class="barra-valor">{{ d.entradasVendidas }}</span>
              <div class="barra-columna" :style="{ height: `${(d.entradasVendidas / maxDia) * 140 + 4}px` }">
                <q-tooltip>{{ fecha(d.fecha) }}: {{ d.entradasVendidas }} entradas · {{ soles(d.monto) }}</q-tooltip>
              </div>
              <span class="barra-fecha">{{ fecha(d.fecha) }}</span>
            </div>
          </div>
        </q-card-section>
      </q-card>

      <!-- Criterios 4 y 7: ventas por evento con fila de totales -->
      <q-table flat bordered title="Ventas por evento" :rows="reporte.ventasPorEvento" :columns="colEventos" row-key="idEvento" :pagination="{ rowsPerPage: 0 }" hide-pagination class="reporte-card q-mb-lg">
        <template #body-cell-estado="p">
          <q-td :props="p"><q-chip dense outline :color="p.row.sumaAlTotal ? 'grey-5' : 'negative'">{{ p.row.estado }}</q-chip></q-td>
        </template>
        <template #bottom-row>
          <q-tr class="fila-total">
            <q-td>Total</q-td><q-td />
            <q-td class="text-right">{{ reporte.aforoTotal }}</q-td>
            <q-td class="text-right">{{ reporte.entradasVendidas }}</q-td>
            <q-td class="text-right">{{ reporte.porcentajeAforoOcupado }}%</q-td>
            <q-td class="text-right">{{ soles(reporte.totalRecaudado) }}</q-td><q-td />
          </q-tr>
        </template>
      </q-table>

      <!-- Criterios 6, 7 y 9: detalle de ventas (cancelados no suman al total) -->
      <q-table flat bordered title="Detalle de ventas" :rows="reporte.detalleVentas" :columns="colDetalle" :row-key="(r) => r.numeroCompra + r.evento" :pagination="{ rowsPerPage: 10 }" class="reporte-card">
        <template #body-cell-estado="p">
          <q-td :props="p"><q-chip dense outline :color="p.row.sumaAlTotal ? 'positive' : 'negative'">{{ p.row.estado }}</q-chip></q-td>
        </template>
        <template #bottom-row>
          <q-tr class="fila-total">
            <q-td>Total</q-td><q-td /><q-td />
            <q-td class="text-right">{{ reporte.entradasVendidas }}</q-td>
            <q-td class="text-right">{{ soles(reporte.totalRecaudado) }}</q-td><q-td /><q-td />
          </q-tr>
        </template>
      </q-table>
    </template>
  </q-page>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { Notify } from 'quasar';
import { getMyEvents } from '../api/organizer.js';
import { getReporte, descargarReporte } from '../api/reportes.js';
import { getErrorMessage } from '../api/axios.js';

const eventos = ref([]);
const filtro = reactive({ idEvento: null, desde: '', hasta: '' });
const reporte = ref(null);
const cargando = ref(false);
const error = ref('');
const exportando = ref('');

const soles = (monto) => `S/ ${Number(monto ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// "2026-10-01" se lee como fecha local (sin desfase de un día)
const aFecha = (valor) => new Date(String(valor).length === 10 ? `${valor}T00:00` : valor);
const fecha = (valor) => aFecha(valor).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
const fechaHora = (valor) => new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(aFecha(valor));
// Criterio 3: "hasta" no puede ser anterior a "desde"
const fechasValidas = () => !filtro.desde || !filtro.hasta || filtro.hasta >= filtro.desde || 'La fecha final no puede ser anterior a la inicial';

const tarjetas = computed(() => [
  { label: 'Total recaudado', valor: soles(reporte.value.totalRecaudado), icon: 'payments' },
  { label: 'Entradas vendidas', valor: reporte.value.entradasVendidas, icon: 'confirmation_number' },
  { label: '% de aforo ocupado', valor: `${reporte.value.porcentajeAforoOcupado}%`, icon: 'groups' },
  { label: 'Asistentes que ingresaron', valor: reporte.value.asistentesIngresaron, icon: 'how_to_reg' },
]);
const maxDia = computed(() => Math.max(1, ...reporte.value.ventasPorDia.map((d) => d.entradasVendidas)));

const colEventos = [
  { name: 'evento', label: 'Evento', field: 'evento', align: 'left' },
  { name: 'fecha', label: 'Fecha', field: 'fecha', align: 'left', format: fechaHora },
  { name: 'aforo', label: 'Aforo', field: 'aforo', align: 'right' },
  { name: 'vendidas', label: 'Vendidas', field: 'entradasVendidas', align: 'right' },
  { name: 'ocupacion', label: '% ocupación', field: 'porcentajeOcupacion', align: 'right', format: (v) => `${v}%` },
  { name: 'monto', label: 'Monto', field: 'montoRecaudado', align: 'right', format: soles },
  { name: 'estado', label: 'Estado', field: 'estado', align: 'center' },
];
const colDetalle = [
  { name: 'numero', label: 'N° compra', field: 'numeroCompra', align: 'left' },
  { name: 'comprador', label: 'Comprador', field: 'comprador', align: 'left' },
  { name: 'evento', label: 'Evento', field: 'evento', align: 'left' },
  { name: 'cantidad', label: 'Cantidad', field: 'cantidad', align: 'right' },
  { name: 'total', label: 'Total', field: 'total', align: 'right', format: soles },
  { name: 'fecha', label: 'Fecha y hora', field: 'fechaCompra', align: 'left', format: fechaHora },
  { name: 'estado', label: 'Estado', field: 'estado', align: 'center' },
];

async function cargar() {
  if (fechasValidas() !== true) return;
  cargando.value = true;
  error.value = '';
  try {
    reporte.value = (await getReporte(filtro)).reporte;
  } catch (e) {
    error.value = getErrorMessage(e);
    reporte.value = null;
  } finally {
    cargando.value = false;
  }
}

async function exportar(tipo) {
  exportando.value = tipo;
  try {
    await descargarReporte(tipo, filtro);
  } catch (e) {
    Notify.create({ type: 'negative', message: getErrorMessage(e) });
  } finally {
    exportando.value = '';
  }
}

onMounted(async () => {
  try {
    eventos.value = (await getMyEvents()).filter((e) => e.estado !== 'Borrador');
  } catch {
    // el filtro por evento queda vacío; el reporte general igual se carga
  }
  cargar();
});
</script>

<style scoped>
.reporte-card { border-radius: 14px; }
.reporte-filtros { display: grid; grid-template-columns: 2fr 1fr 1fr auto; gap: 12px; align-items: start; }
.reporte-tarjetas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.reporte-valor { font-size: 26px; font-weight: 700; margin-top: 4px; }
.barras { display: flex; align-items: flex-end; gap: 10px; overflow-x: auto; min-height: 190px; padding-bottom: 4px; }
.barra { display: flex; flex-direction: column; align-items: center; min-width: 46px; }
.barra-columna { width: 28px; border-radius: 6px 6px 0 0; background: var(--q-primary); }
.barra-valor, .barra-fecha { font-size: 11px; opacity: 0.7; }
.fila-total { font-weight: 700; background: rgba(255, 255, 255, 0.06); }
@media (max-width: 900px) {
  .reporte-filtros { grid-template-columns: 1fr 1fr; }
  .reporte-tarjetas { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 600px) {
  .reporte-filtros { grid-template-columns: 1fr; }
}
</style>
