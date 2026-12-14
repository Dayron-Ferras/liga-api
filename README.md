# API de la Liga de Fútbol

Backend en Node.js + Express + PostgreSQL (base de datos `proyecto2`).
Sigue la estructura del curso: `routes → controllers → models`, validación con `zod` y middleware `cors`.

## Puesta en marcha
1. Instalar dependencias: `npm install` (esta versión añade `pdfkit`, `nodemailer`, `smtp-server`, `mailparser` y las fuentes `dejavu-fonts-ttf`, por lo que necesita internet una vez)
2. Copiar `.env.example` a `.env` y rellenar los valores (contraseña de PostgreSQL y `JWT_SECRET`).
3. Ejecutar **en orden** los scripts de `sql/` sobre `proyecto2` (pgAdmin → Query Tool, o `psql -U postgres -d proyecto2 -f sql/01_mejoras.sql`). Se pueden repetir sin problema:
   - `01_mejoras.sql` (nombres con tildes, eliminar equipos)
   - `02_estadios_temporadas.sql` (renombrar/eliminar estadios, reglas de temporadas)
   - `03_partidos.sql` (fecha dentro de la temporada también al modificar, goles no negativos)
   - `04_futbolistas.sql` (nombres con más letras, funciones de entrenador que faltaban, validación de negativos)
   - `05_estadisticas_partido.sql` (solo jugadores de los equipos del partido, función de eliminar)
   - `06_correccion_datos_y_reglas.sql` (corrige datos inconsistentes y reglas; cada cambio explica cómo deshacerlo)
   - `07_usuarios.sql` (rol obligatorio y válido, nombres únicos, siempre debe quedar un ADMIN)
   - `08_fusion_barcelona.sql` (fusiona "Barcelona" dentro de "FC Barcelona"; explica sus reglas al inicio)
   - `09_imagenes.sql` (columna `imagen` para equipos, futbolistas y estadios)

   **Haz una copia de seguridad antes del 06**, porque modifica datos:
   `C:\yoo\programas\bin\pg_dump -U postgres -F c -f backup_antes_06.backup proyecto2`
4. Arrancar: `npm run dev` (con recarga) o `npm start`.
5. Probar con `api.http` (extensión *REST Client* de VS Code) o abrir `http://localhost:1234/health`.

## Módulos disponibles
| Ruta | Descripción |
|---|---|
| `/auth` | login, sesión y cambio de la propia contraseña (`PATCH /auth/password`) |
| `/usuarios` | Gestión de cuentas (solo ADMIN): crear, modificar rol/nombre/contraseña y eliminar |
| `/equipos` | CRUD de equipos |
| `/estadios` | CRUD de estadios (`?q=` para buscar/autocompletar) |
| `/temporadas` | CRUD de temporadas (fechas `AAAA-MM-DD`) |
| `/partidos` | CRUD de partidos; filtros `temporada, equipo, rival, local, visitante, estadio, fecha, desde, hasta`; el detalle incluye los jugadores con estadísticas |
| `/futbolistas` | Lectura de jugadores y entrenadores (`tipo, equipo, posicion, q`); el detalle incluye las estadísticas de su posición |
| `/jugadores` | Alta, modificación y baja de jugadores (solo ADMIN); cada posición tiene sus propias estadísticas |
| `/entrenadores` | Alta, modificación y baja de entrenadores (solo ADMIN) |
| `/partidos/:id/estadisticas` | Goles y asistencias de cada jugador en un partido (relación muchos a muchos); escritura solo ADMIN |
| `/futbolistas/:id/estadisticas` | Historial de un jugador partido a partido, con totales |
| `/reportes/:tipo` | Reportes `posiciones`, `all-stars`, `estado-equipo` y `partidos`. `?formato=json\|pdf` y `?lang=es\|en` (USER y ADMIN) |
| `/reportes/enviar` | Envía un reporte en PDF por correo (máx. 10 por usuario y hora) |

Eliminar un equipo, estadio o temporada con partidos registrados, o un jugador con estadísticas en partidos, devuelve **409**: el historial no se borra.

## Imágenes
- `PUT /equipos/:nombre/imagen`, `/futbolistas/:id/imagen` y `/estadios/:nombre/imagen` (solo ADMIN) suben o reemplazan la imagen; `DELETE` en la misma ruta la quita. Se envía como `multipart/form-data` con el campo `imagen` (PNG, JPG o WEBP, máx. 2 MB).
- Los `GET` de esos módulos devuelven `imagen_url` (por ejemplo `/imagenes/ab12….png`, o `null`). Para mostrarla: `<img src="http://localhost:1234{imagen_url}">`. Las imágenes son públicas porque un `<img>` no puede enviar el token.
- El tipo se comprueba por el contenido real del archivo (no por su nombre ni su extensión); SVG y GIF no se aceptan. Los archivos se guardan con nombre aleatorio en `uploads/` y la API borra del disco la imagen anterior al reemplazarla. Al arrancar limpia las imágenes que ya no usa nadie.
- Requiere ejecutar `sql/09_imagenes.sql` (añade la columna `imagen`, nula por defecto).

## Reportes, PDF y correo
- **Reportes** (cada uno cruza varias tablas): `posiciones` (equipo + partidos + temporada, `?temporada=`), `all-stars` (once ideal con las tablas por posición), `estado-equipo` (`?equipo=`: ficha, entrenador, plantilla, balance y partidos; `?temporada=` opcional) y `partidos` (los mismos filtros que `GET /partidos`).
- **PDF**: añade `?formato=pdf` y la API descarga el archivo. `?lang=en` genera el PDF en inglés. Usa la fuente DejaVu (incluida en `node_modules`), así que funciona sin internet y con nombres como "Vlahović".
- **Correo**: `POST /reportes/enviar` con `{ reporte, parametros, destinatario, asunto?, mensaje?, lang? }` genera el PDF y lo envía adjunto. Si el servidor de correo no responde devuelve 502 (`MAIL_UNAVAILABLE`).
- **Defensa sin internet**: ejecuta `npm run mail` en otra terminal. Levanta un servidor SMTP local (puerto 1025) y una bandeja web en <http://localhost:8025> donde se ven los correos y se descargan los adjuntos. Los valores por defecto de `.env.example` ya apuntan ahí. Para un SMTP real, cambia las variables `SMTP_*` del `.env`.

## Autenticación y roles
- `POST /auth/login` con `{ "nombre", "contrasena" }` devuelve un token.
- Las demás rutas exigen la cabecera `Authorization: Bearer <token>`.
- `USER`: solo consulta. `ADMIN`: consulta, crea, modifica y elimina.
- Las contraseñas se comparan con SHA-256 (columna `usuarios.contrasena`) para que la app de Java siga funcionando.
  Cuando se retire la app de Java, solo hay que cambiar `utils/passwords.js` a bcrypt.

## Sesiones y seguridad
- Cada petición comprueba en la base que el usuario siga existiendo: si se elimina, cambia de rol o cambia de contraseña, sus tokens anteriores dejan de valer al instante.
- Tras 5 intentos fallidos de login (por IP y usuario) se bloquea durante 15 minutos (código 429).
- La contraseña nunca se devuelve en ninguna respuesta.

## Formato de errores (para el frontend)
```json
{ "code": "VALIDATION_ERROR", "message": "Datos inválidos", "errors": [{ "campo": "mascota", "mensaje": "..." }] }
```
Códigos HTTP: 400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no existe, 409 duplicado o en uso, 500 error interno.
`code` es estable: el frontend puede usarlo para traducir el mensaje.

## Cómo añadir un módulo nuevo
Copiar el patrón de `equipos`: `schemas/x.js` → `models/x.js` → `controllers/x.js` → `routes/x.js` y registrar la ruta en `app.js`.

## Pendiente de seguridad en tu PostgreSQL local
Si cambiaste `pg_hba.conf` a `trust` para recuperar la contraseña, vuelve a `md5` y reinicia el servicio.
