const key = (user, event) => `eventos-checkout:${user}:${event}`;
export function readAttempt(user, event) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key(user, event)));
    if (value && /^[0-9a-f-]{36}$/i.test(value.codigoOperacion) && value.idEvento === Number(event)
      && Number.isInteger(value.cantidad) && value.cantidad >= 1 && value.cantidad <= 10
      && Number.isFinite(value.precio) && value.precio >= 0) return value;
  } catch { /* no hay un intento válido */ }
  return null;
}
// Solo metadatos de la operación: jamás tarjeta, CVV, titular ni JWT.
export function rememberAttempt(user, event, quantity, price) {
  const previous = readAttempt(user, event);
  if (previous) return previous;
  const value = { codigoOperacion: crypto.randomUUID(), idEvento: Number(event), cantidad: Number(quantity), precio: Number(price) };
  sessionStorage.setItem(key(user, event), JSON.stringify(value));
  return value;
}
export function forgetAttempt(user, event) { sessionStorage.removeItem(key(user, event)); }
export function paymentError(form, price, now = new Date()) {
  if (Number(price) === 0) return '';
  if (!form.titularTarjeta?.trim() || form.titularTarjeta.trim().length > 100) return 'Ingresa el titular (máximo 100 caracteres).';
  if (!/^\d{16}$/.test(form.numeroTarjeta || '')) return 'La tarjeta debe tener 16 dígitos.';
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(form.vencimiento || '')) return 'Usa el formato MM/AA para el vencimiento.';
  const [month, year] = form.vencimiento.split('/').map(Number);
  if (new Date(2000 + year, month, 1) <= now) return 'La tarjeta está vencida.';
  if (!/^\d{3}$/.test(form.cvv || '')) return 'El CVV debe tener 3 dígitos.';
  return '';
}
export function purchasePayload(attempt, form) {
  const { codigoOperacion, idEvento, cantidad } = attempt;
  return { codigoOperacion, idEvento, cantidad, ...(attempt.precio > 0 ? {
    titularTarjeta: form.titularTarjeta.trim(), numeroTarjeta: form.numeroTarjeta,
    vencimiento: form.vencimiento, cvv: form.cvv,
  } : {}) };
}
export function ticketStatus(ticket) {
  if (ticket.eventoCancelado || ticket.estado === 'Anulada') return { label: 'Anulada', color: 'negative', qr: false };
  if (ticket.estado === 'Utilizada') return { label: 'Utilizada', color: 'secondary', qr: false };
  if (ticket.estado === 'Valida') return { label: 'Válida', color: 'positive', qr: true };
  return { label: ticket.estado || 'Sin confirmar', color: 'grey', qr: false };
}
