# EventosPeruIA · Frontend

Frontend de EventosPeruIA hecho con Vue 3, Quasar 2, Vue Router y Vite.

## Requisitos
- Node.js 20.19+ o 22.12+
- API EventosPeruIA corriendo en http://localhost:5166

## Ejecutar
```bash
npm install
npm run dev
```
Abre http://127.0.0.1:9000. Las llamadas a `/api` y `/imagenes` pasan por el proxy de Vite hacia la API.

## Usuarios de prueba (contraseña: Prueba123)
- Asistente: maria.quispe@gmail.com
- Organizador: carlos.mendoza@gmail.com
- Administrador: admin@eventosperu.pe

## Pantallas
- Inicio, Explorar eventos y detalle
- Login y registro
- Compra de entradas y Mis entradas (QR y PDF)
- Recomendados e intereses
- Notificaciones
- Mis eventos del organizador: crear, editar, publicar, cancelar e imagen de portada
- Check-in con código o cámara
- Administración: moderación, historial y categorías
- Asistente PeruIA (IA)
