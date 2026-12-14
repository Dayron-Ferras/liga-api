/* ===================================================================
   i18n.js — Internacionalización (Español / English) de "La Liga"
   - El código y el HTML están escritos en español (idioma por defecto).
   - Con el idioma "en", este módulo traduce cada texto que aparece en la página
     (fijo o generado después por JavaScript) usando el diccionario EN y las REGLAS.
   - Un texto sin traducción se deja tal cual (en español).
   - El idioma elegido se guarda en localStorage; al cambiarlo se recarga la página.
   =================================================================== */
(() => {
    'use strict';

    const IDIOMAS = ['es', 'en'];
    let idioma = 'es';
    try {
        const guardado = localStorage.getItem('ligaIdioma');
        if (IDIOMAS.includes(guardado)) idioma = guardado;
    } catch { /* sin almacenamiento: se queda en español */ }

    window.ligaIdioma = idioma;
    window.ligaLocale = idioma === 'en' ? 'en-US' : 'es-ES';
    document.documentElement.lang = idioma;

    // ------------------------------------------------------------------
    // Diccionario: texto exacto en español -> inglés
    // ------------------------------------------------------------------
    const EN = {
        // Acceso
        'Iniciar Sesión': 'Sign in', 'Nombre de usuario': 'Username', 'Ej.: Dayron': 'e.g. Dayron', 'Contraseña': 'Password',
        'Mostrar': 'Show', 'Ocultar': 'Hide', 'Mostrar contraseña': 'Show password', 'Ocultar contraseña': 'Hide password',
        'Mantener abierta la sesión': 'Keep me signed in', 'Entrar': 'Sign in', 'Iniciando...': 'Signing in...',
        'Continuar sin iniciar sesión': 'Continue without signing in', 'Acceso seguro': 'Secure access',
        'Usa el nombre y contraseña registrados en la base de datos.': 'Use the username and password registered in the database.',
        'Ingresa el nombre de usuario.': 'Enter your username.', 'Ingresa la contraseña.': 'Enter your password.',
        'Usuario o contraseña incorrectos.': 'Incorrect username or password.',
        'Tu sesión ha caducado o ya no es válida. Inicia sesión de nuevo.': 'Your session has expired or is no longer valid. Sign in again.',
        'El servidor tardó demasiado en responder.': 'The server took too long to respond.',
        'Respuesta inesperada del servidor al iniciar sesión (falta el token o el rol del usuario).': 'Unexpected server response while signing in (the token or the user role is missing).',
        'No tienes permisos para acceder al panel de Administración.': 'You do not have permission to open the Administration panel.',
        'Error desconocido.': 'Unknown error.',
        // Navegación y estructura
        'Navegación principal': 'Main navigation', 'Próximos Partidos': 'Upcoming Matches', 'Clasificación': 'Standings',
        'Goleadores': 'Top Scorers', 'Asistentes': 'Top Assists', 'Once inicial': 'Starting XI', 'Jugadores': 'Players',
        'Reportes': 'Reports', 'Administración': 'Administration', 'Cerrar Sesión': 'Sign out', 'Idioma': 'Language',
        'Cerrar aviso': 'Close notice', 'Gestión administrativa': 'Administrative management',
        '© 2026 La Liga. Todos los derechos reservados.': '© 2026 La Liga. All rights reserved.',
        // Páginas de error
        'Página no encontrada': 'Page not found',
        'La dirección que buscas no existe en La Liga. Puede que el enlace esté mal escrito o que la página se haya movido.': 'The address you are looking for does not exist in La Liga. The link may be mistyped or the page may have moved.',
        'Acceso denegado': 'Access denied',
        'No tienes permisos para ver esta página. El panel de Administración es solo para cuentas con rol de administrador.': 'You do not have permission to view this page. The Administration panel is only for accounts with the administrator role.',
        'Volver al inicio': 'Back to home',
        // Partidos, clasificación, goleadores, once
        'Navegador de jornadas': 'Matchday navigator', '← Jornada anterior': '← Previous matchday', 'Jornada siguiente →': 'Next matchday →',
        'Jornada anterior': 'Previous matchday', 'Jornada siguiente': 'Next matchday',
        'Cargando partidos...': 'Loading matches...', 'No hay partidos programados.': 'There are no scheduled matches.',
        'No hay partidos registrados para esta jornada.': 'There are no matches recorded for this matchday.',
        'Fecha:': 'Date:', 'Fecha por confirmar': 'Date to be confirmed', 'Estadio por confirmar': 'Stadium to be confirmed',
        'Tabla de Posiciones': 'League Table', 'Clasificación de la temporada regular': 'Regular season standings',
        'Escudo': 'Crest', 'Pos': 'Pos', 'Equipo': 'Team', 'PJ': 'P', 'G': 'W', 'E': 'D', 'P': 'L', 'Pts': 'Pts',
        'Máximos Goleadores': 'Top Scorers', 'Máximos Asistentes': 'Top Assist Providers', 'Jugador': 'Player', 'Goles': 'Goals',
        'Asistencias': 'Assists', 'Cargando...': 'Loading...',
        'Los mejores jugadores de cada posición (formación 1-4-3-3), según goles + asistencias.': 'The best players in each position (1-4-3-3 formation), by goals + assists.',
        'Portero': 'Goalkeeper', 'Por definir': 'To be decided', 'Sin jugador': 'No player',
        'El servidor no devolvió jugadores.': 'The server returned no players.',
        'Actualiza los datos deportivos obtenidos desde la API.': 'Refresh the sports data obtained from the API.',
        'Actualizar Datos': 'Refresh data', 'Actualizando...': 'Refreshing...',
        // Jugadores y equipos (vista pública)
        'Buscar Jugadores': 'Find Players', 'Nombre': 'Name', 'Posición': 'Position', 'Ej.: Vinícius': 'e.g. Vinícius',
        'Todas las posiciones': 'All positions', 'Todos los equipos': 'All teams', 'Limpiar filtros': 'Clear filters',
        'Cargando jugadores...': 'Loading players...', 'No hay jugadores que coincidan con los filtros.': 'No players match the filters.',
        'Posición desconocida': 'Unknown position', 'Equipo desconocido': 'Unknown team', 'Nacionalidad desconocida': 'Unknown nationality',
        'Cargando datos del equipo...': 'Loading team data...', 'Cerrar detalle': 'Close details', 'Plantilla': 'Squad',
        'Provincia:': 'Province:', 'Mascota:': 'Mascot:', 'Campeonatos:': 'Championships:', 'No disponible': 'Not available',
        'No hay jugadores registrados para este equipo.': 'There are no players registered for this team.',
        'PORTERO': 'Goalkeeper', 'DEFENSA': 'Defender', 'CENTROCAMPISTA': 'Midfielder', 'DELANTERO': 'Forward',
        'Defensa': 'Defender', 'Centrocampista': 'Midfielder', 'Delantero': 'Forward',
        // Administración: pestañas y común
        'Panel de Administración': 'Administration Panel', 'Usuarios': 'Users', 'Equipos': 'Teams', 'Estadios': 'Stadiums',
        'Temporadas': 'Seasons', 'Partidos': 'Matches', 'Entrenadores': 'Coaches', 'Estadísticas': 'Statistics',
        'Cancelar': 'Cancel', 'Acciones': 'Actions', 'Editar': 'Edit', 'Eliminar': 'Delete', 'Actualizar': 'Update',
        'No hay registros disponibles.': 'There are no records available.',
        'Eliminado correctamente.': 'Deleted successfully.', 'Registro creado correctamente.': 'Record created successfully.',
        'Registro actualizado correctamente.': 'Record updated successfully.',
        'No hay equipos disponibles': 'No teams available',
        'No hay una sesión validada con el servidor: inicia sesión con una cuenta de administrador.': 'There is no session validated by the server: sign in with an administrator account.',
        // Usuarios
        'Nombre de 3 a 50 caracteres (letras, números, espacios y . _ @ -), único. Contraseña de 8 a 100 caracteres. Debe existir siempre al menos un administrador y no puedes eliminar tu propia cuenta.': 'Name of 3 to 50 characters (letters, numbers, spaces and . _ @ -), unique. Password of 8 to 100 characters. There must always be at least one administrator and you cannot delete your own account.',
        'Rol': 'Role', 'Usuario': 'User', 'Administrador': 'Administrator', 'Guardar usuario': 'Save user',
        'Dejar vacía para no cambiarla': 'Leave empty to keep it',
        'El nombre debe tener de 3 a 50 caracteres y solo puede contener letras, números, espacios y . _ @ -': 'The name must have 3 to 50 characters and can only contain letters, numbers, spaces and . _ @ -',
        'La contraseña debe tener entre 8 y 100 caracteres.': 'The password must have between 8 and 100 characters.',
        // Equipos
        'Nombre, provincia y mascota obligatorios. Los campeonatos ganados no pueden superar los participados. Un equipo con partidos registrados no se puede eliminar.': 'Name, province and mascot are required. Championships won cannot exceed those entered. A team with recorded matches cannot be deleted.',
        'Provincia': 'Province', 'Mascota': 'Mascot', 'Campeonatos participados': 'Championships entered', 'Campeonatos ganados': 'Championships won',
        'Guardar equipo': 'Save team', 'Participados': 'Entered', 'Ganados': 'Won',
        'El nombre del equipo es obligatorio.': 'The team name is required.', 'La provincia es obligatoria.': 'The province is required.', 'La mascota es obligatoria.': 'The mascot is required.',
        'Los campeonatos ganados no pueden superar los participados.': 'Championships won cannot exceed those entered.',
        // Estadios
        'Un estadio utilizado en partidos no se puede eliminar.': 'A stadium used in matches cannot be deleted.',
        'Capacidad máxima': 'Maximum capacity', 'Capacidad': 'Capacity', 'Audiencia total': 'Total attendance', 'Guardar estadio': 'Save stadium',
        'Ej.: 50000': 'e.g. 50000', 'El nombre del estadio es obligatorio.': 'The stadium name is required.',
        'La capacidad máxima debe ser un número entero mayor que 0.': 'The maximum capacity must be a whole number greater than 0.',
        // Temporadas
        'La fecha de fin no puede ser anterior a la de inicio. Una temporada con partidos no se puede eliminar.': 'The end date cannot be earlier than the start date. A season with matches cannot be deleted.',
        'ID de temporada': 'Season ID', 'Fecha de inicio': 'Start date', 'Fecha de fin': 'End date', 'Guardar temporada': 'Save season',
        'Inicio': 'Start', 'Fin': 'End', 'La fecha de inicio es obligatoria.': 'The start date is required.', 'La fecha de fin es obligatoria.': 'The end date is required.',
        'El ID de la temporada debe ser un entero positivo.': 'The season ID must be a positive whole number.',
        'La fecha de fin no puede ser anterior a la de inicio.': 'The end date cannot be earlier than the start date.',
        // Partidos
        'Cada partido requiere una temporada, un estadio y dos equipos diferentes; la fecha debe estar dentro de la temporada. Goles y asistencias no pueden ser negativos y las asistencias de un equipo no pueden superar a sus goles. Las asistencias del partido son el tope que podrás repartir entre sus jugadores en la pestaña Estadísticas. Al eliminar un partido se eliminan también sus estadísticas por jugador.': 'Each match requires a season, a stadium and two different teams; the date must fall within the season. Goals and assists cannot be negative and a team\'s assists cannot exceed its goals. The match assists are the limit you can distribute among its players in the Statistics tab. Deleting a match also deletes its per-player statistics.',
        'ID del partido': 'Match ID', 'Ej.: PART20': 'e.g. PART20', 'Equipo local': 'Home team', 'Equipo visitante': 'Away team', 'Temporada': 'Season',
        'Fecha': 'Date', 'Estadio': 'Stadium', 'Goles local': 'Home goals', 'Goles visitante': 'Away goals',
        'Asistencias local': 'Home assists', 'Asistencias visitante': 'Away assists', 'Guardar partido': 'Save match',
        'Local': 'Home', 'Visitante': 'Away', 'Resultado': 'Result', 'Asist. (L - V)': 'Assists (H - A)',
        'Cargando equipos...': 'Loading teams...', 'Cargando temporadas...': 'Loading seasons...', 'Cargando estadios...': 'Loading stadiums...',
        'Selecciona el equipo local': 'Select the home team', 'Selecciona el equipo visitante': 'Select the away team',
        'Selecciona una temporada': 'Select a season', 'Selecciona un estadio': 'Select a stadium',
        'No hay equipos disponibles (revisa la conexión con el backend)': 'No teams available (check the connection to the backend)',
        'La fecha es obligatoria.': 'The date is required.', 'Selecciona un estadio.': 'Select a stadium.',
        'Selecciona el equipo local.': 'Select the home team.', 'Selecciona el equipo visitante.': 'Select the away team.', 'Selecciona una temporada.': 'Select a season.',
        'El ID solo puede contener letras, números, guion y guion bajo (máximo 20 caracteres).': 'The ID can only contain letters, numbers, hyphens and underscores (maximum 20 characters).',
        'El equipo local y el visitante deben ser diferentes.': 'The home and away teams must be different.',
        'Los goles y las asistencias deben ser números enteros no negativos.': 'Goals and assists must be non-negative whole numbers.',
        'Las asistencias del local no pueden superar a sus goles.': 'The home team assists cannot exceed its goals.',
        'Las asistencias del visitante no pueden superar a sus goles.': 'The away team assists cannot exceed its goals.',
        // Jugadores / entrenadores (admin)
        'Número de camiseta de 1 a 99, sin repetir dentro del equipo. Edad de 1 a 100. Las estadísticas propias dependen de la posición. No se puede eliminar un jugador con estadísticas en partidos.': 'Shirt number from 1 to 99, not repeated within the team. Age from 1 to 100. Specific statistics depend on the position. A player with match statistics cannot be deleted.',
        'ID': 'ID', 'Número': 'Number', 'Edad': 'Age', 'Partidos jugados': 'Matches played', 'Guardar jugador': 'Save player',
        'Nº': 'No.', 'Asist.': 'Ast.', 'Años de experiencia': 'Years of experience', 'Experiencia (años)': 'Experience (years)', 'Guardar entrenador': 'Save coach',
        'Tiros a puerta': 'Shots on target', 'Pases completos': 'Completed passes', 'Intercepciones': 'Interceptions', 'Entradas': 'Tackles',
        'Bloqueos': 'Blocks', 'Atajadas': 'Saves', 'Goles encajados': 'Goals conceded',
        'El ID es obligatorio.': 'The ID is required.', 'El nombre es obligatorio.': 'The name is required.', 'Selecciona un equipo.': 'Select a team.',
        'El número de camiseta debe estar entre 1 y 99.': 'The shirt number must be between 1 and 99.',
        'La edad debe estar entre 1 y 100.': 'The age must be between 1 and 100.',
        'Los años de experiencia deben estar entre 0 y 80.': 'Years of experience must be between 0 and 80.',
        // Estadísticas por partido
        'Estadísticas por partido': 'Statistics per match',
        'El futbolista debe pertenecer a uno de los dos equipos del partido. Los goles de los jugadores de un equipo no pueden superar los goles del equipo en el partido, ni sus asistencias las que el partido registra para ese equipo (se editan en la pestaña Partidos).': 'The player must belong to one of the two teams in the match. The goals of a team\'s players cannot exceed the team\'s goals in the match, nor their assists those the match records for that team (edited in the Matches tab).',
        'Partido': 'Match', 'Futbolista': 'Footballer', 'Guardar estadística': 'Save statistic', 'Actualizar estadística': 'Update statistic',
        'Selecciona un partido': 'Select a match', 'Selecciona un futbolista': 'Select a footballer',
        'Selecciona un partido.': 'Select a match.', 'Selecciona un futbolista.': 'Select a footballer.',
        'Selecciona un partido para ver sus estadísticas.': 'Select a match to see its statistics.',
        'Este partido todavía no tiene estadísticas registradas.': 'This match has no recorded statistics yet.',
        'Los goles no pueden ser negativos.': 'Goals cannot be negative.', 'Las asistencias no pueden ser negativas.': 'Assists cannot be negative.',
        'El futbolista debe pertenecer a uno de los dos equipos del partido.': 'The player must belong to one of the two teams in the match.',
        'Estadística registrada correctamente.': 'Statistic recorded successfully.', 'Estadística actualizada correctamente.': 'Statistic updated successfully.',
        'Estadística eliminada correctamente.': 'Statistic deleted successfully.', '¿Eliminar esta estadística?': 'Delete this statistic?',
        'Editando estadística. Pulsa "Cancelar" para salir.': 'Editing statistic. Press "Cancel" to exit.',
        // Contraseña propia
        'Cambiar contraseña propia': 'Change your own password',
        'La contraseña nueva debe tener entre 8 y 100 caracteres y ser distinta de la actual.': 'The new password must have between 8 and 100 characters and be different from the current one.',
        'Contraseña actual': 'Current password', 'Contraseña nueva': 'New password', 'Cambiar contraseña': 'Change password',
        'La contraseña nueva debe tener entre 8 y 100 caracteres.': 'The new password must have between 8 and 100 characters.',
        'La contraseña nueva debe ser distinta de la actual.': 'The new password must be different from the current one.',
        'Contraseña cambiada correctamente. Tus otras sesiones han dejado de ser válidas.': 'Password changed successfully. Your other sessions are no longer valid.',
        // Imágenes
        'Imagen (PNG, JPG o WEBP, máx. 2 MB)': 'Image (PNG, JPG or WEBP, max. 2 MB)', 'Subir imagen': 'Upload image', 'Quitar imagen': 'Remove image',
        'Selecciona primero una imagen.': 'Select an image first.', 'Imagen subida correctamente.': 'Image uploaded successfully.',
        'Imagen eliminada correctamente.': 'Image removed successfully.', '¿Quitar la imagen?': 'Remove the image?',
        'Solo se permiten imágenes PNG, JPG o WEBP.': 'Only PNG, JPG or WEBP images are allowed.', 'La imagen no puede pesar más de 2 MB.': 'The image cannot be larger than 2 MB.',
        'Guarda primero el registro para poder subirle una imagen.': 'Save the record first to be able to upload an image.',
        // Reportes
        'Consulta los reportes de la liga, descárgalos en PDF o envíalos por correo electrónico.': 'View the league reports, download them as PDF or send them by email.',
        'Reporte': 'Report', 'Tabla de posiciones': 'League table', 'Once ideal (All-Stars)': 'Best XI (All-Stars)', 'Estado de un equipo': 'Team status',
        'Sin especificar': 'Not specified', 'Escribe para buscar...': 'Type to search...', 'Rival (opcional, requiere equipo)': 'Opponent (optional, requires team)',
        'Desde': 'From', 'Hasta': 'To', 'Idioma del PDF': 'PDF language', 'Ver reporte': 'View report', 'Descargar PDF': 'Download PDF',
        'Enviar por correo': 'Send by email', 'Correo del destinatario': 'Recipient email', 'nombre@dominio.com': 'name@domain.com',
        'Asunto (opcional)': 'Subject (optional)', 'Mensaje (opcional)': 'Message (optional)', 'Enviar PDF por correo': 'Send PDF by email',
        'Generando reporte...': 'Generating report...', 'Generando PDF...': 'Generating PDF...', 'Enviando correo...': 'Sending email...',
        'PDF descargado correctamente.': 'PDF downloaded successfully.', 'No hay datos para mostrar.': 'There is no data to show.',
        'Indica el equipo del que quieres el reporte.': 'Enter the team you want the report for.',
        'Para filtrar por rival debes indicar también el equipo.': 'To filter by opponent you must also enter the team.',
        'La fecha "desde" no puede ser posterior a "hasta".': 'The "from" date cannot be later than "to".',
        'Ese equipo no existe. Elige uno de la lista de sugerencias.': 'That team does not exist. Pick one from the suggestions.',
        'El rival no existe. Elige uno de la lista de sugerencias.': 'That opponent does not exist. Pick one from the suggestions.',
        'Escribe el correo del destinatario.': 'Enter the recipient email.', 'El correo del destinatario no es válido.': 'The recipient email is not valid.',
        'El correo es demasiado largo (máximo 120 caracteres).': 'The email is too long (maximum 120 characters).',
        'El asunto no puede pasar de 120 caracteres.': 'The subject cannot exceed 120 characters.',
        'El asunto no puede tener saltos de línea.': 'The subject cannot contain line breaks.',
        'El mensaje no puede pasar de 1000 caracteres.': 'The message cannot exceed 1000 characters.',
        'No se pudo enviar el correo: el servidor de correo no responde.': 'The email could not be sent: the mail server is not responding.',
        'Temporada:': 'Season:', 'Total:': 'Total:', 'Datos generales': 'General information', 'Entrenador': 'Coach', 'Balance': 'Record',
        'Máximo goleador': 'Top scorer', 'Sin entrenador': 'No coach', 'Puntuación': 'Score', 'Filtros': 'Filters', 'Sin filtros': 'No filters',
        'GF': 'GF', 'GC': 'GA', 'DG': 'GD', 'Jugados': 'Played', 'Empatados': 'Drawn', 'Perdidos': 'Lost',
        'PG': 'W', 'PE': 'D', 'PP': 'L',
        // Servidor (mensajes más comunes)
        'La solicitud no es válida (datos incorrectos).': 'The request is not valid (incorrect data).',
        'Tu sesión no es válida o ha caducado. Inicia sesión de nuevo.': 'Your session is not valid or has expired. Sign in again.',
        'No tienes permisos para realizar esta acción.': 'You do not have permission to perform this action.',
        'El recurso no existe en el servidor.': 'The resource does not exist on the server.',
        'Conflicto: ese dato ya existe.': 'Conflict: that data already exists.',
        'El servidor rechazó los datos enviados.': 'The server rejected the submitted data.',
        'Demasiados intentos. Espera un momento e inténtalo de nuevo.': 'Too many attempts. Wait a moment and try again.',
        'Error interno del servidor.': 'Internal server error.',
        'Debes iniciar sesión': 'You must sign in', 'Sesión inválida o expirada': 'Invalid or expired session',
        'No tienes permiso para realizar esta acción': 'You do not have permission to perform this action',
        'Usuario o contraseña incorrectos': 'Incorrect username or password', 'Datos inválidos': 'Invalid data',
        'Ya existe un registro con esos datos': 'A record with that data already exists', 'Origen no permitido': 'Origin not allowed',
        'Equipo no encontrado': 'Team not found', 'Usuario no encontrado': 'User not found', 'Partido no encontrado': 'Match not found',
        'Estadio no encontrado': 'Stadium not found', 'Temporada no encontrada': 'Season not found', 'Futbolista no encontrado': 'Footballer not found',
        'Ya existe un equipo con ese nombre': 'A team with that name already exists', 'Ya existe un usuario con ese nombre': 'A user with that name already exists',
        'Algún valor enviado no es válido': 'One of the submitted values is not valid',
        'No se puede completar: el registro está relacionado con otros datos': 'Cannot be completed: the record is related to other data',
        'No puedes eliminar tu propia cuenta.': 'You cannot delete your own account.',
        'Demasiados correos enviados. Inténtalo más tarde.': 'Too many emails sent. Try again later.'
    };

    // Sujetos de mensajes del tipo "<sujeto> no puede ser negativo."
    const SUJETOS = {
        'Los campeonatos participados': 'Championships entered', 'Los campeonatos ganados': 'Championships won', 'La audiencia': 'Attendance',
        'Las estadísticas': 'Statistics', 'Los partidos jugados': 'Matches played', 'Los goles': 'Goals', 'Las asistencias': 'Assists'
    };
    const ETIQUETAS = [
        [/^el usuario "(.*)"$/, 'user "$1"'], [/^el equipo "(.*)"$/, 'team "$1"'], [/^el estadio "(.*)"$/, 'stadium "$1"'],
        [/^la temporada (.*)$/, 'season $1'], [/^el partido (.*)$/, 'match $1'], [/^al jugador "(.*)"$/, 'player "$1"'], [/^al entrenador "(.*)"$/, 'coach "$1"']
    ];
    const etiqueta = texto => {
        for (const [re, rep] of ETIQUETAS) if (re.test(texto)) return texto.replace(re, rep);
        return texto;
    };
    const tr = texto => traducir(texto);

    // ------------------------------------------------------------------
    // Reglas para textos con datos variables (número, nombre, hora...)
    // ------------------------------------------------------------------
    const REGLAS = [
        [/^Jornada (\d+)$/, 'Matchday $1'],
        [/^El servidor respondió con el estado (\d+)\.$/, 'The server responded with status $1.'],
        [/^Estadio: (.+)$/, 'Stadium: $1'],
        [/^Datos actualizados a las (.+)\.$/, 'Data refreshed at $1.'],
        [/^(.+) · dorsal (\d+)$/, (m, p, n) => `${tr(p)} · number ${n}`],
        [/^(.+) · (\d+) años$/, '$1 · $2 years'],
        [/^(\S.*) · (Admin|Usuario)$/, (m, n, r) => `${n} · ${r === 'Usuario' ? 'User' : 'Admin'}`],
        [/^(\d+) ganados \/ (\d+) participados$/, '$1 won / $2 entered'],
        [/^Editando: (.+)\. Pulsa "Cancelar" para salir\.$/, (m, e) => `Editing: ${etiqueta(e)}. Press "Cancel" to exit.`],
        [/^¿Eliminar (.+)\? Esta acción no se puede deshacer\.$/, (m, e) => `Delete ${etiqueta(e)}? This action cannot be undone.`],
        [/^(.+) no puede ser negativo\.$/, (m, s) => `${SUJETOS[s] || s} cannot be negative.`],
        [/^No se pudieron cargar los datos: (.+)$/, (m, e) => `The data could not be loaded: ${tr(e)}`],
        [/^No se pudo cargar la clasificación: (.+)$/, (m, e) => `The standings could not be loaded: ${tr(e)}`],
        [/^No se pudieron cargar los partidos: (.+)$/, (m, e) => `The matches could not be loaded: ${tr(e)}`],
        [/^No se pudieron cargar los futbolistas: (.+)$/, (m, e) => `The footballers could not be loaded: ${tr(e)}`],
        [/^No se pudieron cargar los jugadores: (.+)$/, (m, e) => `The players could not be loaded: ${tr(e)}`],
        [/^No se pudieron cargar las estadísticas: (.+)$/, (m, e) => `The statistics could not be loaded: ${tr(e)}`],
        [/^No se pudieron cargar temporadas y estadios: (.+)$/, (m, e) => `Seasons and stadiums could not be loaded: ${tr(e)}`],
        [/^No se pudieron cargar las estadísticas de su posición \(no se puede guardar para no perderlas\): (.+)$/, (m, e) => `The position statistics could not be loaded (saving is blocked so they are not lost): ${tr(e)}`],
        [/^No se pudo conectar con el backend \((.+)\)\. Comprueba que esté en marcha y que CORS permita este origen\.$/, 'Could not connect to the backend ($1). Check that it is running and that CORS allows this origin.'],
        [/^No hay una sesión validada con el servidor, por eso no se pueden cargar los datos\..*$/, 'There is no session validated by the server, so the data cannot be loaded. Sign out and sign in with a valid account.'],
        [/^La fecha del partido debe estar dentro de la temporada \((.+) a (.+)\)\.$/, 'The match date must be within the season ($1 to $2).'],
        [/^(.+) solo marcó (\d+) gol\(es\) en este partido; con estos datos los jugadores sumarían (\d+)\.$/, '$1 only scored $2 goal(s) in this match; with this data its players would add up to $3.'],
        [/^(.+) solo registra (\d+) asistencia\(s\) en este partido; con estos datos los jugadores sumarían (\d+)\. Súbelas antes en la pestaña Partidos\.$/, '$1 only records $2 assist(s) in this match; with this data its players would add up to $3. Raise them first in the Matches tab.'],
        [/^Correo enviado a (.+) con el archivo (.+)\.$/, 'Email sent to $1 with the file $2.'],
        [/^(\d+) partido\(s\)$/, '$1 match(es)'],
        [/^Total: (\d+)$/, 'Total: $1'],
        [/^Temporada (\d+) \((.+) → (.+)\)$/, 'Season $1 ($2 → $3)'],
        [/^(.+): La solicitud no es válida \(datos incorrectos\)\.(.*)$/, (m, c, r) => `${c}: The request is not valid (incorrect data).${r}`],
        [/^Conflicto: el equipo tiene partidos registrados y no se puede eliminar\.$/, 'Conflict: the team has recorded matches and cannot be deleted.'],
        [/^Conflicto: siempre debe existir al menos un administrador\.$/, 'Conflict: there must always be at least one administrator.'],
        // Mensajes de validación del servidor (los más frecuentes)
        [/^(.+) no puede estar vacío\.$/, '$1 cannot be empty.'],
        [/^(.+) \(campo obligatorio\)\.$/, '$1 (required field).'],
        [/^(.+) no puede pasar de (\d+) caracteres\.$/, '$1 cannot exceed $2 characters.'],
        [/^(.+) debe ser un número entero\.$/, '$1 must be a whole number.'],
        [/^(.+) debe ser un número\.$/, '$1 must be a number.'],
        [/^(.+) debe ser un texto\.$/, '$1 must be text.'],
        [/^(.+) es obligatori[oa]\.$/, '$1 is required.']
    ];

    // ------------------------------------------------------------------
    // Traducción de un texto (conserva los espacios de los extremos)
    // ------------------------------------------------------------------
    function traducir(texto) {
        if (idioma === 'es' || typeof texto !== 'string') return texto;
        const limpio = texto.trim();
        if (!limpio) return texto;
        let resultado = EN[limpio];
        if (resultado === undefined) {
            for (const [re, rep] of REGLAS) {
                if (re.test(limpio)) { resultado = limpio.replace(re, rep); break; }
            }
        }
        if (resultado === undefined) return texto;
        return texto.replace(limpio, () => resultado);
    }
    window.traducirTexto = traducir;
    const VALORES_EN = new Set(Object.values(EN));

    // ------------------------------------------------------------------
    // Aplicación al DOM (texto y atributos) y observador de cambios
    // ------------------------------------------------------------------
    const ATRIBUTOS = ['placeholder', 'aria-label', 'title'];
    const IGNORAR = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
    window.ligaSinTraducir = new Set(); // textos que no tienen traducción (para depuración)

    function traducirAtributos(el) {
        ATRIBUTOS.forEach(a => {
            const v = el.getAttribute(a);
            if (v) { const t = traducir(v); if (t !== v) el.setAttribute(a, t); }
        });
    }

    function traducirNodo(nodo) {
        if (idioma === 'es') return;
        if (nodo.nodeType === 3) {
            if (IGNORAR.has(nodo.parentNode?.nodeName)) return;
            const original = nodo.nodeValue;
            const t = traducir(original);
            if (t !== original) nodo.nodeValue = t;
            else if (original.trim() && !VALORES_EN.has(original.trim()) && /[áéíóúñ¿¡]|\b(el|la|los|las|de|del|no|se|por|para|con|un|una)\b/i.test(original)) window.ligaSinTraducir.add(original.trim());
            return;
        }
        if (nodo.nodeType !== 1 || IGNORAR.has(nodo.nodeName)) return;
        traducirAtributos(nodo);
        nodo.childNodes.forEach(traducirNodo);
    }

    function iniciar() {
        const selector = document.getElementById('selector-idioma');
        if (selector) {
            selector.value = idioma;
            selector.addEventListener('change', () => {
                try { localStorage.setItem('ligaIdioma', selector.value); } catch { /* ignorar */ }
                window.location.reload();
            });
        }
        if (idioma === 'es') return;

        document.title = traducir(document.title);
        traducirNodo(document.body);
        new MutationObserver(registros => {
            for (const r of registros) {
                if (r.type === 'childList') r.addedNodes.forEach(traducirNodo);
                else if (r.type === 'characterData') traducirNodo(r.target);
                else if (r.type === 'attributes') traducirAtributos(r.target);
            }
        }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
})();
