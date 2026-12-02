export const textLength = (value, min, max) =>
  (typeof value === 'string' && value.trim().length >= min && value.trim().length <= max) || `Ingresa entre ${min} y ${max} caracteres.`;
export const capacityRule = (value, minimum = 1) =>
  (value !== '' && value !== null && Number.isInteger(Number(value)) && Number(value) >= minimum && Number(value) <= 10000) || `El aforo debe ser un entero entre ${minimum} y 10000.`;
export const priceRule = value =>
  (value !== null && /^\d+(\.\d{1,2})?$/.test(String(value)) && Number(value) <= 9999.99) || 'Ingresa de 0 a 9999.99, con hasta dos decimales.';
export const futureRule = value =>
  (!!value && Number.isFinite(new Date(value).getTime()) && new Date(value).getTime() > Date.now()) || 'El inicio debe ser posterior a la fecha y hora actuales.';
export const endRule = (value, start) =>
  (!!value && !!start && new Date(value) > new Date(start)) || 'El fin debe ser posterior al inicio.';
export function eventPayload(form, confirmarCambios = false) {
  return {
    nombre: form.nombre.trim(), descripcion: form.descripcion.trim(),
    idCategoria: Number(form.idCategoria),
    // Se conserva la hora local esperada por DateTime del backend, sin conversión a UTC.
    fechaHoraInicio: form.fechaHoraInicio, fechaHoraFin: form.fechaHoraFin,
    departamento: form.departamento.trim(), distrito: form.distrito.trim(), direccion: form.direccion.trim(),
    aforoMaximo: Number(form.aforoMaximo), precio: Number(form.precio),
    publicar: !!form.publicar, confirmarCambios,
  };
}
export function imageRule(file) {
  if (!file) return 'Selecciona una imagen.';
  if (!/\.(jpe?g|png)$/i.test(file.name)) return 'Selecciona un archivo JPG o PNG.';
  if (!file.size || file.size > 2 * 1024 * 1024) return 'La imagen debe pesar más de 0 y hasta 2 MB.';
  return true;
}
