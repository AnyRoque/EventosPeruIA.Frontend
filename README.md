# EventosPeruIA · Frontend

Entrega 3 con Vue 3, Quasar 2, Vue Router y Vite. Diseño basado en las referencias de Figma.

## Ejecutar

Requiere Node.js 20.19+ o 22.12+ y npm.

```powershell
npm.cmd install
npm.cmd run dev
```

Abre http://127.0.0.1:9000. Vite mantiene el puerto fijo para evitar confusiones con el backend.
Para compilar: `npm.cmd run build`. Para revisar la compilación: `npm.cmd run preview`.

## Check-in del organizador

Ruta /#/check-in, accesible desde Mis eventos → Control de ingreso; exige sesión y rol Organizador verificado. Login conserva el destino. GET /api/CheckIn/eventos devuelve los eventos publicados del día del organizador; no se inventan eventos si la lista está vacía. GET /CheckIn/{id}/resumen devuelve datos con ingresados/vendidas/ultimosIngresos. POST /CheckIn/validar envía {idEvento,codigo}; código GUID del QR, recortado. HTTP200 NO significa acceso: se evalúa datos.permitido. Ya utilizada, anulada, otro evento y código desconocido son rechazos 200; fuera de horario es 400 con permitido=false. Solo permitido=true muestra éxito. Backend verifica propiedad y horario (3h antes hasta fechaHoraFin) y marca Utilizada con transacción.

El código se puede escribir/pegar o recibir de lector que actúe como teclado. Cámara opcional con BarcodeDetector qr_code, solo en contexto seguro y navegador compatible (https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector). Solicita cámara únicamente al pulsar Leer QR; detiene pistas al leer, cancelar, cambiar evento o salir. Leer con cámara valida automáticamente al detectar el QR y registra el ingreso si el backend lo permite. La cámara se detiene antes de enviar el código; exige Nueva validación y volver a abrir cámara para otra entrada. Escribir o pegar conserva el botón Validar entrada. Sin dependencias nuevas. Cámara real pendiente de prueba manual con dispositivo/permiso; existe alternativa manual. Rechazos y resultados inciertos bloquean otro envío hasta Nueva validación. Sin reintento automático, se recarga resumen también en error. Un error de conexión/5xx no se presenta como rechazo definitivo porque la entrada pudo registrarse. Respuestas antiguas no se muestran en otra cuenta/evento; doble envío bloqueado.

Pruebas: `node --test tests/checkin.test.mjs tests/checkin.integration.mjs`. Reales solo GET/login (no consumir entradas). Simulación local aislada: `npm.cmd run build` y `node tests/checkin.preview.mjs`, abrir http://127.0.0.1:9012/#/check-in. Cuenta prueba@example.test / Prueba123. Códigos de prueba: 11111111-1111-1111-1111-111111111111 permite una vez; 22222222-2222-2222-2222-222222222222 anulada; 33333333-3333-3333-3333-333333333333 fuera de horario; 44444444-4444-4444-4444-444444444444 guarda y pierde respuesta. Nunca conecta a BD. No cambia Mis entradas para mostrar Vencida: falta fechaHoraFin o indicador de vencimiento en su DTO; pendiente del backend.

## Pantallas

- /#/check-in: validación de entradas y resumen del organizador.

- /#/administracion: moderación de Eventos, Usuarios y Reseñas e Historial, solo Administrador verificado.
- /#/recomendados: recomendaciones reales y edición de 1 a 5 intereses, requiere sesión.
- /#/compra/:id: cantidad, total, pago simulado, confirmación y reintento sin duplicados.
- /#/mis-entradas: entradas reales del usuario, filtro, QR local y PDF autenticado.
- /#/login: inicio de sesión real, validación, contraseña visible/oculta, errores y carga.
- /#/registro: registro real de Asistente, Organizador o Ambos, con validaciones y confirmación de creación.
- /#/inicio: portada con categorías activas y eventos reales destacados/próximos.
- /#/explorar: catálogo real, filtros por palabra/categoría/departamento/distrito/fechas, paginación y detalle en diálogo.
- /#/notificaciones: lectura individual y marcar todas como leídas.
- /#/mis-eventos: gestión real de eventos del organizador: crear, editar, publicar, cancelar y portada.

## Administración: Eventos, Usuarios y Reseñas

GET /api/Moderacion/eventos y /usuarios usan buscar, estado y pagina, con respuesta {datos:{items,total,pagina,tamanoPagina,totalPaginas}}. Se usan los permisos puedeSuspender/puedeReactivar del evento. La propia cuenta del administrador no muestra Suspender. Suspender/reactivar envía PATCH /api/Moderacion/{eventos|usuarios}/{id}/{suspender|reactivar} con {motivo}, después de confirmación. Suspender exige 10–500 caracteres recortados; reactivar acepta vacío o 10–500 para evitar que el backend sustituya motivos cortos por uno genérico. Suspender evento no cancela entradas vendidas.

La lista se vuelve a consultar tanto en éxito como en error: el backend podría guardar el estado e historial antes de fallar al notificar. No se reenvían acciones automáticamente. La navegación y el enlace requieren Administrador verificado, y el backend aplica su propia autorización. Búsqueda, filtros, paginación y estados de carga/error/vacío conectados. Las cinco secciones del panel están conectadas; quedan las pruebas manuales de escritura y los flujos completos.

Reseñas usa GET /api/Moderacion/resenas con búsqueda por evento o comentario, estados Visible/Oculta y paginación. Muestra evento, autor, calificación, comentario como texto y fecha. Solo una reseña Visible ofrece Ocultar: confirmación del contenido y motivo de 10–500 caracteres, PATCH /api/Moderacion/resenas/{id}/ocultar con {motivo}. Ocultar retira la reseña del evento, registra historial y notifica al autor. El backend no dispone de restauración; la interfaz lo avisa antes de confirmar. Ante error se recarga la lista porque la ocultación puede haberse guardado antes de fallar la notificación.

Pruebas: `node --test tests/moderation.test.mjs tests/moderation.integration.mjs`. Las escrituras se prueban con HTTP simulado; las pruebas reales usan solo GET/login, sin suspender/reactivar ni ocultar datos existentes. Los escenarios simulados verifican ocultamiento confirmado, motivo inválido, acciones incompatibles, filtros, vacío y error después de guardar.

## Categorías de administración

Pestaña Categorías, solo Administrador. GET /api/Categoria/admin devuelve lista completa directa, con idCategoria, nombre, descripcion, estado Activa/Inactiva y cantidadEventos. Búsqueda por nombre y filtro por estado locales sobre esa lista completa (no API paginada). Crear POST /Categoria, editar PUT /Categoria/{id}; nombre recortado de 3–80, descripción opcional hasta 250, mensajes de duplicados y errores del servidor. La edición conserva los campos ante errores; éxito únicamente tras respuesta confirmada. Cambiar estado requiere diálogo explícito con nombre y cantidad de eventos: PATCH /Categoria/{id}/desactivar?confirmar=true o /reactivar. El backend conserva la asociación de eventos y exige al menos una categoría activa; también se bloquea la última activa en la interfaz usando la lista completa. No eliminación. Se recarga después de éxito/error y no se reenvían escrituras automáticamente ante resultados inciertos. Sesión verificada, bloqueo de doble envío y descarte de respuestas de otra cuenta. Cambiar de pestaña está bloqueado durante escrituras.

Pruebas: `node --test tests/categories.test.mjs tests/categories.integration.mjs`. Crear/editar/cambios de estado se verifican solo con HTTP simulado; reales solo GET/login con cuentas y categorías existentes. No se agrega data ni se desactivan categorías en la BD durante las pruebas automáticas.

## Historial de moderación

Pestaña Historial dentro de /#/administracion, exclusivamente Administrador. GET /api/Moderacion/historial con accion, desde, hasta (YYYY-MM-DD sin conversión UTC) y pagina. El backend incluye todo el día final y ordena de más reciente a más antiguo, 20 por página. Se muestran fecha/hora, administrador, acción, tipo y elemento afectado, motivo como texto; no hay edición ni borrado. Filtros por cinco acciones conocidas y fechas opcionales, calendario válido y desde <= hasta; limpiar reinicia filtros/página. Actualizar y paginar conservan los filtros aplicados, no los cambios todavía sin aplicar. Carga, vacío, error/reintento y descarte de respuestas de otra sesión comparten el estado de moderación.

Pruebas en los mismos scripts moderation: filtros de fechas, lectura exclusiva, paginación, error y reintento por transporte simulado; permisos y filtrado inclusivo con registros existentes mediante GET/login. No se crean acciones para llenar el historial.

## Recomendaciones e intereses

GET /api/Recomendacion devuelve {datos:{titulo,esPopular,tieneIntereses,eventos}}. Se conserva el orden y motivo del servidor; no se inventan porcentajes de afinidad. El backend aplica reglas de intereses, compras, visitas recientes y ubicación; si no tiene señales usa populares del departamento. No utiliza un modelo generativo en esta implementación.

GET /api/Recomendacion/intereses devuelve catálogo directo; GET /api/Recomendacion/mis-intereses devuelve {datos:[...]}. PUT en la misma ruta envía {idIntereses:[...]} y reemplaza intereses del usuario autenticado. Intereses y categorías son catálogos distintos. El editor valida 1–5, confirma éxito solo tras respuesta y recarga recomendaciones. Cancelar no guarda. Carga, vacío, error/reintento y cambio de cuenta tienen estados independientes. Ver evento abre el detalle y su compra existente.

Pruebas: `node --test tests/recommendations.test.mjs` utiliza HTTP simulado sin BD; `node --test tests/recommendations.integration.mjs` consulta cuentas existentes con GET y login, sin PUT ni visitas. El guardado real queda para prueba manual del usuario.

## Compra y entradas

Desde el detalle, Comprar entradas abre el checkout protegido por sesión. Pago simulado: el botón Completar datos de prueba rellena una tarjeta ficticia; una tarjeta terminada en 0000 es rechazada por el backend. Los eventos gratuitos no solicitan tarjeta. Confirmar sí crea una compra real en la BD aunque no realiza un cargo bancario.

POST /api/Compra envía codigoOperacion (GUID), idEvento, cantidad (1–10) y datos de prueba solo cuando hay precio. Un intento incierto conserva GUID/cantidad/precio en sessionStorage por usuario y evento; no persiste tarjeta/CVV. El reintento conserva el GUID incluso tras recargar. Un 402 exige iniciar otro intento; 400/403/404/409 permiten corregir. Nunca se reintenta automáticamente. El backend valida cupos, propiedad y fecha y calcula el importe definitivo.

GET /api/Compra/mis-entradas devuelve una lista directa. GET /api/Compra/{id} devuelve el resumen. GET /api/Compra/entradas/{id}/pdf y /api/Compra/{id}/pdf se descargan como Blob con Bearer, sin token en la URL. El QR codifica codigoEntrada localmente con [qrcode](https://github.com/soldair/node-qrcode); entradas anuladas/utilizadas no muestran un QR activo. Las canceladas conservan su comprobante PDF.

Pruebas sin insertar datos: `node --test tests/purchases.test.mjs` (servidor HTTP simulado local), `node --test tests/purchases.integration.mjs` (solo lecturas reales con cuentas existentes). Las consultas de detalle autenticado registran visitas en el backend; estas pruebas no las ejecutan. Crear compras reales queda para prueba manual autorizada.

Para reproducir el flujo visual aislado: compila y ejecuta `node tests/checkout.preview.mjs`, luego abre http://127.0.0.1:9011/#/compra/4. El simulador usa memoria y no se conecta al backend. Cualquier correo/contraseña de prueba permite ingresar. Tarjeta terminada en 0000 devuelve rechazo; 2222 pierde la respuesta tras guardar en memoria: recarga y reintenta para recuperar la misma compra. No simula PDF; el PDF se comprueba con datos existentes en el backend real. Detén el simulador con Ctrl+C.

## Autenticación y registro reales

- POST /api/Usuario/login: recibe correo/password; obtiene token JWT.
- GET /api/Usuario/perfil: comprueba el token y recupera los roles reales al iniciar sesión y al recargar.
- POST /api/Usuario/registro: crea la cuenta y confirma únicamente con HTTP 201. Después se inicia sesión manualmente.

Axios envía Bearer automáticamente en peticiones protegidas. El token se guarda en sessionStorage sin contraseñas. La sesión se elimina al salir, al vencer el JWT o cuando el servidor rechaza el token con 401. Un error de permisos 403 no cierra una sesión válida.

Inicio y Explorar son públicos. Notificaciones requiere sesión y Mis eventos requiere el rol Organizador confirmado por el perfil. La API sigue siendo responsable de autorizar los recursos; las guardas del frontend sirven para navegación. Notificaciones consulta datos reales del usuario y guarda la lectura en la API. Mis eventos ya guarda los cambios mediante la API.

El backend debe estar iniciado en http://localhost:5166. El proxy de Vite conecta /api con ese servidor. Para otro destino revisa .env.example. Los botones demo solo completan las credenciales de las cuentas sintéticas.

## Pruebas de integración

Con el backend local iniciado y las cuentas del seed cargadas:

```powershell
node --test tests/auth.integration.mjs
node --test tests/registro.integration.mjs
```

Las pruebas usan cuentas existentes de EventosPeruIA_DatosPrueba.sql. Registro comprueba validaciones y correo duplicado; no crea cuentas. Las pruebas de eventos consultan detalle público para no insertar visitas. No ejecutar contra producción.

Para probar manualmente sin agregar datos: inicia sesión con una cuenta existente y recarga. En Registro comprueba campos obligatorios o el rechazo de un correo existente; no envíes un alta válida con correo nuevo. Una cuenta Asistente no debe poder abrir /#/mis-eventos; una Organizador sí. La gestión utiliza datos reales y las acciones confirmadas modifican la BD.

## Cuenta de prueba

Si cargaste EventosPeruIA_DatosPrueba.sql en el backend actualizado:

- maria.quispe@gmail.com
- carlos.mendoza@gmail.com
- admin@eventosperu.pe

Contraseña de las cuentas sintéticas: Prueba123. Los botones de acceso rápido solo completan campos; el servidor comprueba las credenciales. Inicio y Explorar requieren el backend para consultar eventos reales.

## Explorar y detalle conectados

- GET /api/Categoria: categorías activas.
- GET /api/Evento: palabra (3 a 100 caracteres), categoría, departamento, distrito, desde/hasta y página. El servidor devuelve hasta 12 eventos por página; solo publicados que aún no terminan.
- GET /api/Evento/{id}: descripción, organizador, dirección, horarios, estado, cupos y reseñas cuando corresponda. Incluye JWT si hay sesión para mostrar las entradas del usuario o si es su evento.
- GET /api/Evento/{id}/disponibilidad: consulta al pulsar «Actualizar detalle y cupos»; no reserva entradas.

Las búsquedas se envían con «Buscar», Enter o al elegir categoría. Cada nueva búsqueda vuelve a la página 1; las peticiones anteriores se cancelan. Los errores no se sustituyen por eventos de ejemplo.
El detalle tiene enlace directo: /#/explorar?evento=ID. Cerrar elimina ese parámetro; Atrás cierra el detalle abierto desde una tarjeta. Las tarjetas de Inicio abren este mismo detalle real.
La compra está conectada y requiere sesión; el catálogo funciona sin iniciar sesión.

Prueba reproducible con API local y al menos un evento publicado vigente:

```powershell
node --test tests/events.integration.mjs
```

No crea ni modifica datos: el detalle se consulta sin sesión para evitar registrar visitas. Al navegar normalmente con sesión, el backend sí registra visitas a eventos ajenos.
Prueba manual: abrir Explorar, buscar «Feria», filtrar categoría y fechas, limpiar filtros, abrir «Ver evento», actualizar cupos y recargar el enlace del detalle. Probar una palabra sin coincidencias y un ID inexistente.

## Publicación en Git

Los cambios se entregan sin commit ni push para revisarlos primero. En la consulta realizada, la rama predeterminada del remoto era feature/US-01-04; no existía main. Verifica la rama de destino con tu equipo antes de subir.

## Imágenes

Fotografías de muestra servidas por Unsplash, guardadas en public/images para que la demostración no dependa de una conexión externa. Orígenes documentados en public/images/SOURCES.md.

## Compatibilidad con el backend actualizado

Login y Registro mantienen su contrato; bcrypt se gestiona en el backend. Los accesos rápidos usan las cuentas actuales indicadas arriba. Las rutas /imagenes se redirigen al backend tanto en dev como en preview; con VITE_API_BASE_URL absoluta se utiliza el host de esa API. Reinicia Vite si estaba abierto.

Pruebas sin insertar datos: node --test tests/*.mjs. La creación exitosa de cuentas y las escrituras reales de gestión/imágenes quedan fuera de las pruebas automáticas para conservar los datos existentes. Las imágenes actuales de los eventos están vacías; se conserva el icono de respaldo.

## Inicio conectado

Inicio usa el catálogo público y las categorías activas. Destacados muestra los primeros tres eventos ordenados por fecha, sin ranking de recomendaciones. Próximos muestra hasta tres que todavía no empiezan y consulta más páginas si es necesario. Las cifras usan el total del servidor y las categorías reales. Los errores de eventos y categorías permiten reintentar por separado, sin sustituir datos por ejemplos. Ver evento abre /#/explorar?evento=ID; las categorías abren el filtro correspondiente.

Prueba: abrir /#/inicio sin sesión, comprobar cifras, pulsar una categoría y abrir un detalle. Se usa navegación anónima para no generar visitas en la BD. node --test tests/home.test.mjs valida selección entre páginas, catálogo vacío y error.

## Mis eventos conectado

GET /api/Evento/mis-eventos devuelve solo eventos propios. El panel respeta puedeEditar y puedeCancelar, permite filtrar por nombre/estado y muestra entradas vendidas y aforo. Crear usa POST /api/Evento; editar PUT /api/Evento/{id}; publicar PATCH /api/Evento/{id}/publicar con confirmación. Un borrador editado conserva su estado hasta publicarlo.

Editar recupera el detalle propio y las categorías. Valida campos, inicio/fin, precio y aforo mínimo vendido. Ante 409 por cambio de programación con ventas pide confirmación antes de reenviar confirmarCambios=true; otros errores se muestran sin confirmar automáticamente.

Cancelar consulta GET /api/Evento/{id}/resumen-cancelacion y muestra entradas, compradores y monto. Solo al confirmar un motivo de 20 a 500 caracteres envía POST /api/Evento/{id}/cancelar. El servidor modifica compras/entradas y genera notificaciones. Portada usa POST multipart con campo imagen y DELETE /api/Evento/{id}/imagen, validación JPG/PNG 2 MB y confirmación para quitarla.

Pruebas: node --test tests/organizer.test.mjs tests/organizer.integration.mjs. Lecturas reales con usuarios existentes y transporte simulado para escrituras. No se ejecutan creaciones, actualizaciones, publicaciones, cancelaciones ni carga/borrado de imágenes sobre la BD. Las escrituras exitosas y la confirmación 409 requieren prueba manual autorizada.

Para revisar sin cambiar datos: ingresar como lucia.torres@gmail.com (Prueba123), abrir Mis eventos, editar el borrador y cerrar sin guardar; consultar cancelación de la charla y volver. No confirmar acciones si se desea conservar la BD.

## Notificaciones conectadas

GET /api/Notificacion?soloNoLeidas=false&pagina=1 devuelve lista paginada (20 por página). GET /api/Notificacion/no-leidas devuelve el contador. La campana se actualiza cada 30 segundos con la pestaña visible, al volver a ella y tras marcar avisos. Se limpia al salir/cambiar de cuenta, descartando respuestas de sesiones anteriores.

PATCH /api/Notificacion/{id}/leer marca un aviso; PATCH /api/Notificacion/leer-todas marca todos los del usuario, no solo la página visible. Ver evento marca primero si estaba pendiente y solo navega al confirmar el servidor. Un fallo no simula una lectura exitosa. Hay filtro Solo pendientes, paginación y reintentos. Un contador fallido se oculta hasta recuperarlo, no se sustituye por cero.

Pruebas: node --test tests/notifications.test.mjs tests/notifications.integration.mjs. GET reales con María y Lucía; PATCH y carreras de sesión con transporte simulado. No se marcan notificaciones reales ni se crean datos. Para revisión sin cambios abre la pantalla, filtra y recarga; pulsar Marcar o Ver evento sí puede modificar el estado de lectura.

## Asistente PeruIA integrado

Se conserva el componente de fix/axios-timeout (b96a87e): botón flotante, diálogo, sugerencias, historial y tarjetas. Visible en el layout principal, también para visitantes; login y registro conservan su layout independiente. Adaptado a los colores actuales, Axios compartido y detalle /explorar?evento=ID. No importa el Quasar CLI, Pinia ni la sesión de esa otra rama.

POST /api/PeruIA/chat envía mensaje (hasta 500 caracteres) e historial (últimos 10 mensajes válidos, sin saludo ni errores). Timeout de 60 segundos solo para esta llamada; los demás mantienen 15 segundos. El endpoint es público: skipAuth evita que un token vencido impida consultar. No se persiste el historial; cambiar cuenta/token, reiniciar o desmontar cancela/descarta la respuesta anterior. Se bloquean sugerencias y envíos simultáneos. Cerrar el diálogo permite que la respuesta termine en la misma conversación. El texto recibido se escapa antes de mostrar HTML; las tarjetas usan interpolación de Vue. Los errores y disponible=false ofrecen el buscador local.

Pruebas aisladas: node --test tests/peruia.test.mjs. Prueba visual sin IA/BD: npm.cmd run build y node tests/peruia.preview.mjs; abrir http://127.0.0.1:9022/#/inicio. El simulador devuelve eventos identificados como simulación y no redirige llamadas al backend. La integración no cambia el RAG del backend: éste consulta eventos/FAQ y arma contexto para la IA. Las respuestas del proveedor real quedan pendientes de prueba.
