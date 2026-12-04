export const departments = [
  "Amazonas",
  "Áncash",
  "Apurímac",
  "Arequipa",
  "Ayacucho",
  "Cajamarca",
  "Callao",
  "Cusco",
  "Huancavelica",
  "Huánuco",
  "Ica",
  "Junín",
  "La Libertad",
  "Lambayeque",
  "Lima",
  "Loreto",
  "Madre de Dios",
  "Moquegua",
  "Pasco",
  "Piura",
  "Puno",
  "San Martín",
  "Tacna",
  "Tumbes",
  "Ucayali",
];
export const nameRule = (value) =>
  /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü ]{2,50}$/.test(value?.trim() || "") ||
  "Usa entre 2 y 50 caracteres, solo letras y espacios.";
export const emailRule = (value) =>
  (value?.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) ||
  "Ingresa un correo válido de hasta 100 caracteres.";
export const phoneRule = (value) =>
  /^9\d{8}$/.test(value) || "El celular debe tener 9 dígitos y comenzar con 9.";
export const passwordRule = (value) =>
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(value) ||
  "Usa 8 caracteres como mínimo, con mayúscula, minúscula y número.";
export function adultRule(value, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || ""))
    return "Selecciona tu fecha de nacimiento.";
  const [year, month, day] = value.split("-").map(Number);
  const birth = new Date(year, month - 1, day);
  if (
    year < 1900 ||
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day
  )
    return "Ingresa una fecha válida.";
  const eighteenth = new Date(
    year + 18,
    month - 1,
    Math.min(day, new Date(year + 18, month, 0).getDate()),
  );
  const current = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return (
    eighteenth <= current || "Debes tener al menos 18 años para registrarte."
  );
}
export const locationRule = (value) =>
  (!!value?.trim() && value.trim().length <= 50) ||
  "Completa este campo (máximo 50 caracteres).";
export const organizerRule = (value) =>
  (value?.trim().length >= 3 && value.trim().length <= 80) ||
  "Usa entre 3 y 80 caracteres.";
export function registrationPayload(form) {
  return {
    perfil: form.perfil,
    nombre: form.nombre.trim(),
    apellido: form.apellido.trim(),
    correo: form.correo.trim().toLowerCase(),
    celular: form.celular,
    fechaNacimiento: form.fechaNacimiento,
    departamento: form.departamento,
    distrito: form.distrito.trim(),
    password: form.password,
    confirmarPassword: form.confirmarPassword,
    nombreOrganizador:
      form.perfil === "Comprar" ? null : form.nombreOrganizador.trim(),
    aceptaTerminos: form.aceptaTerminos,
  };
}
