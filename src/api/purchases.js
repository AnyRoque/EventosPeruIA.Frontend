import api, { getErrorMessage } from './axios.js';

export async function buyTickets(payload) {
  const { data } = await api.post('/Compra', payload);
  if (!data.datos?.idCompra || !Array.isArray(data.datos.entradas))
    throw new Error('No pudimos confirmar el resultado. Reintenta la misma operación o revisa Mis entradas.');
  return data.datos;
}
export async function getPurchase(id, signal) {
  const { data } = await api.get(`/Compra/${id}`, { signal });
  if (!data.datos?.idCompra) throw new Error('No se pudo leer la compra.');
  return data.datos;
}
export async function getMyTickets(signal) {
  const { data } = await api.get('/Compra/mis-entradas', { signal });
  if (!Array.isArray(data)) throw new Error('No se pudieron leer tus entradas.');
  return data;
}
// Los PDF también requieren Bearer; nunca se coloca el token en una URL.
export async function getTicketPdf(id, signal) { return pdf(`/Compra/entradas/${id}/pdf`, signal); }
export async function getPurchasePdf(id, signal) { return pdf(`/Compra/${id}/pdf`, signal); }
async function pdf(path, signal) {
  try {
    const response = await api.get(path, { responseType: 'arraybuffer', signal });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    if (!(blob instanceof Blob) || !(await blob.slice(0, 5).text()).startsWith('%PDF-'))
      throw new Error('El servidor no devolvió un PDF válido.');
    return blob;
  } catch (error) {
    if (error.response?.data) {
      try { error.response.data = JSON.parse(await new Blob([error.response.data]).text()); } catch { /* usa error HTTP */ }
    }
    throw new Error(getErrorMessage(error));
  }
}
export function savePdf(blob, filename) {
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
