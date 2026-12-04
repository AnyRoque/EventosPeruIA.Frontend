import api from './axios.js';

export async function conversar(mensaje, historial, signal) {
  const { data } = await api.post('/PeruIA/chat', { mensaje, historial }, {
    timeout: 60000, signal, skipAuth: true,
  });
  const respuesta = data?.datos;
  if (!respuesta || typeof respuesta.respuesta !== 'string' || !respuesta.respuesta.trim()) {
    throw new Error('PeruIA no devolvió una respuesta válida. Puedes intentar otra pregunta o explorar los eventos.');
  }
  return {
    ...respuesta,
    eventos: Array.isArray(respuesta.eventos) ? respuesta.eventos.filter(evento =>
      Number.isInteger(evento?.idEvento) && evento.idEvento > 0 && typeof evento.nombre === 'string') : [],
  };
}
