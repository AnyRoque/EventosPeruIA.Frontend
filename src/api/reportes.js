import api from './axios.js';

// US-11 Reportes de ventas del organizador (solo sus propios eventos)
function filtros({ idEvento, desde, hasta } = {}) {
  const params = {};
  if (idEvento) params.idEvento = idEvento;
  if (desde) params.desde = desde;
  if (hasta) params.hasta = hasta;
  return params;
}

export async function getReporte(filtro, signal) {
  const { data } = await api.get('/Reporte', { params: filtros(filtro), signal });
  return { mensaje: data.mensaje, reporte: data.datos };
}

// Descarga el Excel o PDF con los mismos filtros del panel
export async function descargarReporte(tipo, filtro) {
  const respuesta = await api.get(`/Reporte/exportar/${tipo}`, {
    params: filtros(filtro), responseType: 'blob', timeout: 60000,
  });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(respuesta.data);
  enlace.download = `ReporteVentas.${tipo === 'excel' ? 'xlsx' : 'pdf'}`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}
