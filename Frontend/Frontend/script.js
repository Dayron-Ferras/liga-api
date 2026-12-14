const BACKEND_URL = 'http://localhost:1234';

// MODO DEMOSTRACIÓN (sin backend / sin base de datos): si el servidor no responde, la app usa datos de
// ejemplo en todas las pestañas y entra con un administrador de PRUEBA para poder probar la interfaz.
// Nada se guarda en ninguna base de datos. Ponlo en false cuando se ensamble con el backend real.
const MODO_DEMO_PERMITIDO = false;
const MENSAJE_DEMO = 'MODO DEMOSTRACIÓN: sin conexión con el backend; se muestran datos de ejemplo y un administrador de prueba (nada se guarda).';

// Deja pasar del login aunque el servidor falle o rechace las credenciales (entra con rol USER, nunca ADMIN,
// salvo el administrador de prueba del modo demostración). Ponlo en false para exigir login real.
const ACCESO_LIBRE = false;

window.ligaApi = {
    getSession() {
        return JSON.parse(localStorage.getItem('ligaSession') || sessionStorage.getItem('ligaSession') || 'null');
    },
    async fetch(ruta, opciones = {}) {
        const session = this.getSession();
        const headers = new Headers(opciones.headers || {});
        if (session?.token) headers.set('Authorization', `Bearer ${session.token}`);
        // Un FormData (subida de imágenes) fija su propio Content-Type con el separador multipart
        if (opciones.body && !(typeof FormData !== 'undefined' && opciones.body instanceof FormData)) headers.set('Content-Type', 'application/json');

        const response = await fetch(`${BACKEND_URL}${ruta}`, { ...opciones, headers });
        if (response.status === 401 && session?.token) {
            localStorage.removeItem('ligaSession');
            localStorage.removeItem('userRole');
            sessionStorage.removeItem('ligaSession');
            window.dispatchEvent(new CustomEvent('liga:sesion-expirada'));
        }
        return response;
    }
};

// Las imágenes subidas se sirven desde el backend: imagen_url llega como ruta relativa (/imagenes/xxx.png) o null
function urlImagen(ruta) {
    return ruta ? `${BACKEND_URL}${ruta}` : '';
}

// Escudo por defecto incluido en el código (no depende de internet)
const ESCUDO_POR_DEFECTO = 'data:image/svg+xml,' + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 30'><path d='M15 2 4 6v8c0 7 5 12 11 14 6-2 11-7 11-14V6z' fill='#13221d' stroke='#10b981' stroke-width='2'/></svg>");

let equipos = [];
let partidos = [];
let mapaEscudos = {}; // nombre de equipo -> URL del escudo (imagen_url del backend)

document.addEventListener('DOMContentLoaded', async () => {
    // Si el servidor responde 401 con un token (sesión caducada o invalidada), se vuelve al login
    window.addEventListener('liga:sesion-expirada', () => {
        cerrarSesion();
        const error = document.getElementById('login-error');
        if (error) error.textContent = 'Tu sesión ha caducado o ya no es válida. Inicia sesión de nuevo.';
    });

    // --- LÓGICA DEL LOGIN ---
    const loginForm = document.getElementById('login-form');
    const loginModal = document.getElementById('login-modal');

    const savedSession = window.ligaApi.getSession();
    const sesionVigente = Boolean(savedSession?.expira && Date.now() < savedSession.expira);

    // Botón "Continuar sin iniciar sesión" (solo si ACCESO_LIBRE está activo)
    const btnInvitado = document.getElementById('btn-invitado');
    if (btnInvitado) {
        btnInvitado.classList.toggle('hidden', !ACCESO_LIBRE);
        btnInvitado.addEventListener('click', async () => {
            btnInvitado.disabled = true;
            await entrarSinValidar(document.getElementById('email')?.value.trim() || 'Invitado',
                document.getElementById('recordar-sesion')?.checked,
                'Has entrado sin iniciar sesión.');
            btnInvitado.disabled = false;
        });
    }

    if (sesionVigente && savedSession.modoOffline && MODO_DEMO_PERMITIDO) {
        loginModal.classList.add('hidden');
        aplicarRoles('ADMIN');
        mostrarAviso(MENSAJE_DEMO);
        cargarDatosOffline();
    } else if (sesionVigente && savedSession.sinAutenticar && ACCESO_LIBRE) {
        await entrarSinValidar(savedSession.nombre, Boolean(localStorage.getItem('ligaSession')),
            'Sesión sin validar con el servidor.');
    } else if (sesionVigente && savedSession.token) {
        try {
            const meResponse = await window.ligaApi.fetch('/auth/me');
            if (meResponse.ok) {
                const data = await meResponse.json();
                const usuario = data.usuario || data;
                const session = { ...savedSession, usuario, rol: usuario.rol, nombre: usuario.nombre };
                guardarSesion(session, Boolean(localStorage.getItem('ligaSession')));
                loginModal.classList.add('hidden');
                aplicarRoles(usuario.rol);
                await cargarDatosRealesDesdeLiga();
            } else {
                limpiarSesionLocal();
                if (ACCESO_LIBRE) await entrarSinValidar(savedSession.nombre, false, 'Tu sesión caducó o no es válida.');
            }
        } catch {
            if (ACCESO_LIBRE) await entrarSinValidar(savedSession.nombre, false, textoSinConexion(), true);
            else loginModal.classList.remove('hidden');
        }
    } else {
        limpiarSesionLocal();
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nombre = document.getElementById('email').value.trim();
            const contrasena = document.getElementById('password').value;
            const loginError = document.getElementById('login-error');
            const recordar = document.getElementById('recordar-sesion')?.checked;

            limpiarError('error-email');
            limpiarError('error-password');
            loginError.textContent = '';

            let isValid = true;
            if (!nombre) {
                mostrarError('error-email', 'Ingresa el nombre de usuario.');
                isValid = false;
            }
            if (!contrasena) {
                mostrarError('error-password', 'Ingresa la contraseña.');
                isValid = false;
            }
            if (!isValid) return;

            const btn = loginForm.querySelector('button[type="submit"]');
            btn.textContent = 'Iniciando...';
            btn.disabled = true;

            // Falla el login: o se muestra el error en el modal, o (ACCESO_LIBRE) se deja pasar con aviso.
            // sinConexion = true -> el backend no responde (si MODO_DEMO_PERMITIDO, se usan datos de ejemplo).
            const fallar = async (mensaje, sinConexion = false) => {
                if (ACCESO_LIBRE) {
                    await entrarSinValidar(nombre, recordar, mensaje, sinConexion);
                } else {
                    loginError.textContent = mensaje;
                }
            };

            let timeout;
            try {
                const controlador = new AbortController();
                timeout = window.setTimeout(() => controlador.abort(), 6000);

                const response = await fetch(`${BACKEND_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nombre, contrasena }),
                    signal: controlador.signal
                });

                const data = await response.json().catch(() => ({}));

                if (!response.ok) {
                    const mensaje = response.status === 401
                        ? 'Usuario o contraseña incorrectos.'
                        : mensajeHttp(response.status, data.message, '', data.errors);
                    await fallar(mensaje, response.status >= 500);
                    if (!ACCESO_LIBRE) document.getElementById('password').select();
                    return;
                }

                const usuario = data.usuario || {};
                if (!data.token || !usuario.rol) {
                    await fallar('Respuesta inesperada del servidor al iniciar sesión (falta el token o el rol del usuario).');
                    return;
                }

                guardarSesion({
                    token: data.token,
                    usuario,
                    rol: usuario.rol,
                    nombre: usuario.nombre || nombre,
                    expira: recordar ? Date.now() + 28800000 : Date.now() + 3600000
                }, recordar);

                loginModal.classList.add('hidden');
                ocultarAviso();
                aplicarRoles(usuario.rol);
                await cargarDatosRealesDesdeLiga();
            } catch (error) {
                console.error('Error de login:', error);
                await fallar(error.name === 'AbortError'
                    ? 'El servidor tardó demasiado en responder.'
                    : textoSinConexion(), true);
            } finally {
                window.clearTimeout(timeout);
                btn.textContent = 'Entrar';
                btn.disabled = false;
            }
        });
    }

    // --- ENRUTADO: #/seccion, con páginas de error 404 (no existe) y 403 (sin permiso) ---
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const ruta = `#/${link.getAttribute('data-target')}`;
            if (window.location.hash === ruta) navegar();
            else window.location.hash = ruta;
        });
    });
    window.addEventListener('hashchange', navegar);
    navegar();

    // Botón recargar (Admin)
    const btnSimular = document.getElementById('btn-simular');
    if (btnSimular) {
        btnSimular.addEventListener('click', async () => {
            const estado = document.getElementById('estado-actualizacion');
            btnSimular.textContent = 'Actualizando...';
            await cargarDatosRealesDesdeLiga();
            btnSimular.textContent = 'Actualizar Datos';
            if (estado) estado.textContent = `Datos actualizados a las ${new Date().toLocaleTimeString(window.ligaLocale || 'es-ES')}.`;
        });
    }

    document.getElementById('btn-logout')?.addEventListener('click', cerrarSesion);
    document.getElementById('aviso-cerrar')?.addEventListener('click', ocultarAviso);

    renderizarOnceInicial();

    document.getElementById('jornada-anterior')?.addEventListener('click', () => {
        if (indiceJornada > 0) {
            indiceJornada--;
            mostrarJornadaActual(window.partidosBackend || []);
        }
    });

    document.getElementById('jornada-siguiente')?.addEventListener('click', () => {
        if (indiceJornada < jornadasDisponibles.length - 1) {
            indiceJornada++;
            mostrarJornadaActual(window.partidosBackend || []);
        }
    });
});

// ==========================================
// RUTAS Y PÁGINAS DE ERROR
// ==========================================
const RUTA_INICIAL = 'proximos-partidos';

function rutaActual() {
    let hash = window.location.hash || '';
    try { hash = decodeURIComponent(hash); } catch { /* dirección mal codificada: se deja tal cual y acabará en 404 */ }
    return hash.replace(/^#\/?/, '') || RUTA_INICIAL;
}

function mostrarSeccion(idSeccion, idEnlace = idSeccion) {
    document.querySelectorAll('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.target === idEnlace));
    document.querySelectorAll('.tab-content').forEach(t => {
        const activa = t.id === idSeccion;
        t.classList.toggle('hidden', !activa);
        t.classList.toggle('active', activa);
    });
    window.dispatchEvent(new CustomEvent('liga:seccion', { detail: idSeccion }));
}

// Decide qué se ve según la dirección y el rol: la sección, un 404 (no existe) o un 403 (sin permiso)
function navegar() {
    const destino = rutaActual();
    const existe = Array.from(document.querySelectorAll('.nav-link')).some(l => l.dataset.target === destino);
    if (!existe) { mostrarSeccion('error-404', null); return; }
    if (destino === 'administracion' && window.ligaApi.getSession()?.rol !== 'ADMIN') { mostrarSeccion('error-403', null); return; }
    mostrarSeccion(destino);
}

// ==========================================
// SESIÓN
// ==========================================
function guardarSesion(session, recordar) {
    if (recordar) {
        localStorage.setItem('ligaSession', JSON.stringify(session));
        sessionStorage.removeItem('ligaSession');
    } else {
        sessionStorage.setItem('ligaSession', JSON.stringify(session));
        localStorage.removeItem('ligaSession');
    }
    localStorage.setItem('userRole', session.rol);
}

function limpiarSesionLocal() {
    localStorage.removeItem('ligaSession');
    sessionStorage.removeItem('ligaSession');
    localStorage.removeItem('userRole');
}

// ==========================================
// FECHAS (la API devuelve las fechas de PostgreSQL; se evita el desfase de un día por zona horaria)
// ==========================================
function fechaISO(valor) {
    if (!valor) return '';
    const texto = String(valor);
    if (/^\d{4}-\d{2}-\d{2}$/.test(texto) || /T00:00:00(\.0+)?Z$/.test(texto)) return texto.slice(0, 10);
    const fecha = new Date(texto);
    if (Number.isNaN(fecha.getTime())) return texto.slice(0, 10);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

function formatearFecha(valor) {
    const [anio, mes, dia] = fechaISO(valor).split('-').map(Number);
    if (!anio) return 'Fecha por confirmar';
    return new Date(anio, mes - 1, dia).toLocaleDateString(window.ligaLocale || 'es-ES', { dateStyle: 'full' });
}

// ==========================================
// MENSAJES DE ERROR Y ESTADO DEL BACKEND
// ==========================================
function mensajeHttp(status, mensajeApi, contexto = '', errores = []) {
    const tr = texto => (window.traducirTexto ? window.traducirTexto(texto) : texto);
    const base = {
        400: 'La solicitud no es válida (datos incorrectos).',
        401: 'Tu sesión no es válida o ha caducado. Inicia sesión de nuevo.',
        403: 'No tienes permisos para realizar esta acción.',
        404: 'El recurso no existe en el servidor.',
        409: 'Conflicto: ese dato ya existe.',
        422: 'El servidor rechazó los datos enviados.',
        429: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
    }[status] || (status >= 500 ? 'Error interno del servidor.' : `El servidor respondió con el estado ${status}.`);
    const detalle = (Array.isArray(errores) ? errores : []).map(e => tr(e.mensaje || e.message)).filter(Boolean).join(' ');
    return `${contexto ? contexto + ': ' : ''}${tr(base)}${mensajeApi ? ` (${tr(mensajeApi)})` : ''}${detalle ? ' ' + detalle : ''}`;
}

async function errorDeRespuesta(response, contexto = '') {
    const data = await response.json().catch(() => ({}));
    return new Error(mensajeHttp(response.status, data.message, contexto, data.errors));
}

function textoSinConexion() {
    return `No se pudo conectar con el backend (${BACKEND_URL}). Comprueba que esté en marcha y que CORS permita este origen.`;
}

// Convierte cualquier error de fetch en un mensaje legible
function mensajeDeError(error) {
    if (error?.name === 'AbortError') return 'El servidor tardó demasiado en responder.';
    if (error instanceof TypeError) return textoSinConexion();
    return error?.message || 'Error desconocido.';
}

function demoActivo() {
    return MODO_DEMO_PERMITIDO && Boolean(window.ligaApi.getSession()?.modoOffline);
}

async function backendDisponible() {
    const controlador = new AbortController();
    const timeout = window.setTimeout(() => controlador.abort(), 2500);
    try {
        await fetch(`${BACKEND_URL}/health`, { signal: controlador.signal });
        return true;
    } catch {
        return false;
    } finally {
        window.clearTimeout(timeout);
    }
}

// ==========================================
// LÓGICA DE LA API
// ==========================================
// ==========================================
// FUNCIONES DE RENDERIZADO
// ==========================================
function renderizarPartidos() {
    const contenedor = document.getElementById('contenedor-partidos');
    contenedor.innerHTML = '';
    if (partidos.length === 0) { contenedor.innerHTML = '<p>No hay partidos programados.</p>'; return; }

    partidos.forEach(partido => {
        const nLocal = escaparTexto(partido.local.nombre);
        const nVisitante = escaparTexto(partido.visitante.nombre);
        const hayMarcador = partido.golesLocal != null && partido.golesVisitante != null;
        const article = document.createElement('article');
        article.className = 'partido';
        article.innerHTML = `
            <header><h3>Jornada ${escaparTexto(partido.jornada)}</h3></header>
            <div class="enfrentamiento">
                <img src="${partido.local.escudo || ESCUDO_POR_DEFECTO}" alt="${nLocal}" class="escudo-partido" onerror="this.src=ESCUDO_POR_DEFECTO">
                <strong>${nLocal}</strong>
                ${hayMarcador
                    ? `<span class="marcador">${escaparTexto(partido.golesLocal)} - ${escaparTexto(partido.golesVisitante)}</span>`
                    : '<span class="vs">vs</span>'}
                <strong>${nVisitante}</strong>
                <img src="${partido.visitante.escudo || ESCUDO_POR_DEFECTO}" alt="${nVisitante}" class="escudo-partido" onerror="this.src=ESCUDO_POR_DEFECTO">
            </div>
            <p>Fecha: <time>${escaparTexto(partido.fecha)}</time></p>
            <p>Estadio: ${escaparTexto(partido.estadio)}</p>
        `;
        contenedor.appendChild(article);
    });
}

function renderizarTabla() {
    const tbody = document.getElementById('tabla-cuerpo');
    tbody.innerHTML = ''; 
    equipos.forEach((equipo, index) => {
        const tr = document.createElement('tr');
        tr.dataset.equipoId = equipo.nombre; // dataset escapa el valor por sí mismo
        tr.className = 'fila-equipo-clasificacion';
        tr.innerHTML = `
            <td><img src="${equipo.escudo || ESCUDO_POR_DEFECTO}" alt="Escudo ${escaparTexto(equipo.nombre)}" class="escudo" onerror="this.src=ESCUDO_POR_DEFECTO"></td>
            <td>${index + 1}</td>
            <td>${escaparTexto(equipo.nombre)}</td>
            <td>${equipo.pj}</td>
            <td>${equipo.g}</td>
            <td>${equipo.e}</td>
            <td>${equipo.p}</td>
            <td><strong>${equipo.pts}</strong></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderizarGoleadores(goleadores) {
    const tbody = document.getElementById('tabla-goleadores');
    tbody.innerHTML = '';

    goleadores.forEach((jugador, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${escaparTexto(jugador.player.name)}</td>
            <td>${jugador.team.crest ? `<img src="${jugador.team.crest}" alt="${escaparTexto(jugador.team.name)}" class="escudo" style="display:inline-block; margin-right:8px; vertical-align:middle;" onerror="this.style.display='none'"> ` : ''}${escaparTexto(jugador.team.shortName || jugador.team.name)}</td>
            <td><strong style="color: var(--accent); font-size: 1.1rem;">${jugador.goals}</strong></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderizarAsistentes(goleadores) {
    const tbody = document.getElementById('tabla-asistencias');
    tbody.innerHTML = '';

    const asistentes = [...goleadores].sort((a, b) => (b.assists || 0) - (a.assists || 0));

    asistentes.forEach((jugador, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${escaparTexto(jugador.player.name)}</td>
            <td>${jugador.team.crest ? `<img src="${jugador.team.crest}" alt="${escaparTexto(jugador.team.name)}" class="escudo" style="display:inline-block; margin-right:8px; vertical-align:middle;" onerror="this.style.display='none'"> ` : ''}${escaparTexto(jugador.team.shortName || jugador.team.name)}</td>
            <td><strong style="color: var(--accent); font-size: 1.1rem;">${jugador.assists || 0}</strong></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderizarTablaBackend(listaEquipos, listaPartidos) {
    const tabla = listaEquipos.map(e => ({
        id: e.nombre_equipo, nombre: e.nombre_equipo, escudo: urlImagen(e.imagen_url), pj: 0, g: 0, e: 0, p: 0, pts: 0
    }));
    const porNombre = new Map(tabla.map(e => [e.nombre, e]));

    listaPartidos.forEach(p => {
        if (p.goles_local == null || p.goles_visitante == null) return;
        const local = porNombre.get(p.equipo_local);
        const visitante = porNombre.get(p.equipo_visitante);
        if (!local || !visitante) return;

        const gl = Number(p.goles_local);
        const gv = Number(p.goles_visitante);
        local.pj++; visitante.pj++;
        if (gl > gv) { local.g++; local.pts += 3; visitante.p++; }
        else if (gv > gl) { visitante.g++; visitante.pts += 3; local.p++; }
        else { local.e++; visitante.e++; local.pts++; visitante.pts++; }
    });

    equipos = tabla.sort((a, b) => b.pts - a.pts || b.g - a.g || a.nombre.localeCompare(b.nombre, 'es'));
    renderizarTabla();
}

// ==========================================
// FUNCIONES DE APOYO
// ==========================================
function aplicarRoles(role) {
    const isAdmin = role === 'ADMIN';
    document.getElementById('nav-administracion')?.classList.toggle('hidden', !isAdmin);
    document.getElementById('btn-simular')?.classList.toggle('hidden', !isAdmin);

    const session = JSON.parse(localStorage.getItem('ligaSession') || sessionStorage.getItem('ligaSession') || 'null');
    const userInfo = document.getElementById('user-info');
    if (userInfo) {
        userInfo.textContent = `${session?.nombre || (isAdmin ? 'Administrador' : 'Usuario')} · ${isAdmin ? 'Admin' : 'Usuario'}`;
        userInfo.classList.remove('hidden');
    }
    document.getElementById('btn-logout')?.classList.remove('hidden');
    navegar(); // el rol puede abrir o cerrar el acceso a la dirección actual (403)
}

function cerrarSesion() {
    localStorage.removeItem('ligaSession');
    localStorage.removeItem('userRole');
    sessionStorage.removeItem('ligaSession');
    sessionStorage.removeItem('ligaIntentosLogin');
    sessionStorage.removeItem('ligaLoginBloqueo');
    document.getElementById('login-form')?.reset();
    const password = document.getElementById('password');
    if (password) password.type = 'password';
    const toggle = document.getElementById('toggle-password');
    if (toggle) {
        toggle.textContent = 'Mostrar';
        toggle.setAttribute('aria-label', 'Mostrar contraseña');
    }
    document.getElementById('login-error').textContent = '';
    document.getElementById('user-info')?.classList.add('hidden');
    document.getElementById('btn-logout')?.classList.add('hidden');
    document.getElementById('nav-administracion')?.classList.add('hidden');
    ocultarAviso();
    document.getElementById('login-modal')?.classList.remove('hidden');
    window.dispatchEvent(new CustomEvent('liga:sesion-cerrada'));
}

function loginErrorSeguro(mensaje) {
    const aviso = document.getElementById('acceso-error');
    if (aviso) {
        aviso.textContent = mensaje;
        window.setTimeout(() => { aviso.textContent = ''; }, 4000);
    }
}

const loginModalSeguro = document.getElementById('login-modal');

document.addEventListener('DOMContentLoaded', () => {
    const password = document.getElementById('password');
    const toggle = document.getElementById('toggle-password');

    toggle?.addEventListener('click', () => {
        const mostrar = password.type === 'password';
        password.type = mostrar ? 'text' : 'password';
        toggle.textContent = mostrar ? 'Ocultar' : 'Mostrar';
        toggle.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
});

function mostrarError(id, mensaje) {
    const span = document.getElementById(id);
    if (span) span.textContent = mensaje;
}

function limpiarError(id) {
    const span = document.getElementById(id);
    if (span) span.textContent = '';
}

function mostrarAviso(texto) {
    const aviso = document.getElementById('aviso-estado');
    const textoEl = document.getElementById('aviso-texto');
    if (!aviso || !textoEl) return;
    textoEl.textContent = texto;
    aviso.classList.remove('hidden');
}

function ocultarAviso() {
    document.getElementById('aviso-estado')?.classList.add('hidden');
}

async function entrarSinValidar(nombre, recordar, motivo, sinConexion = null) {
    if (sinConexion === null) sinConexion = !(await backendDisponible());

    // Backend caído + modo demostración: datos de ejemplo y administrador de prueba
    if (sinConexion && MODO_DEMO_PERMITIDO) {
        activarModoOffline(nombre, recordar, motivo);
        return;
    }

    guardarSesion({
        sinAutenticar: true,
        usuario: { nombre: nombre || 'Invitado', rol: 'USER' },
        rol: 'USER',
        nombre: nombre || 'Invitado',
        expira: Date.now() + (recordar ? 28800000 : 3600000)
    }, recordar);

    document.getElementById('login-modal')?.classList.add('hidden');
    aplicarRoles('USER');
    mostrarAviso(`${motivo} Has entrado sin validar con el servidor, con rol de usuario.`);
    await cargarDatosRealesDesdeLiga();
}

// Mensajes de error por sección (clasificación, goleadores, asistentes, once, jugadores, partidos)
function mostrarErroresPorSeccion(secciones, mensaje) {
    const msg = escaparTexto(mensaje);
    const filas = {
        'tabla-cuerpo': 8, 'tabla-goleadores': 4, 'tabla-asistencias': 4
    };
    secciones.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (filas[id]) el.innerHTML = `<tr><td colspan="${filas[id]}" class="error-carga">${msg}</td></tr>`;
        else el.innerHTML = `<p class="error-carga">${msg}</p>`;
    });
}

function escaparTexto(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
}

function estadoOnce(mensaje) {
    const el = document.getElementById('once-estado');
    if (!el) return;
    el.textContent = mensaje || '';
    el.classList.toggle('hidden', !mensaje);
}

async function cargarDatosRealesDesdeLiga() {
    const session = window.ligaApi.getSession();
    if (!session?.token) {
        if (MODO_DEMO_PERMITIDO && session?.modoOffline) { cargarDatosOffline(); return; }
        const m = 'No hay una sesión validada con el servidor, por eso no se pueden cargar los datos. Cierra sesión e inicia sesión con una cuenta válida.';
        mostrarErroresPorSeccion(['contenedor-partidos', 'tabla-cuerpo', 'tabla-goleadores', 'tabla-asistencias', 'contenedor-jugadores'], m);
        renderizarOnceInicial([]);
        estadoOnce(m);
        return;
    }

    document.getElementById('contenedor-partidos').innerHTML = '<p class="cargando">Cargando partidos...</p>';

    const obtener = async ruta => {
        let response;
        try {
            response = await window.ligaApi.fetch(ruta);
        } catch (error) {
            throw new Error(mensajeDeError(error));
        }
        if (!response.ok) throw await errorDeRespuesta(response, ruta);
        return response.json();
    };

    const [equiposResult, partidosResult, futbolistasResult] = await Promise.allSettled([
        obtener('/equipos'), obtener('/partidos'), obtener('/futbolistas')
    ]);

    // Escudos de los equipos (el backend devuelve la ruta relativa en imagen_url)
    if (equiposResult.status === 'fulfilled') {
        mapaEscudos = Object.fromEntries(equiposResult.value.map(e => [e.nombre_equipo, urlImagen(e.imagen_url)]));
    }

    // Partidos
    if (partidosResult.status === 'fulfilled') {
        window.partidosBackend = partidosResult.value;
        actualizarJornadas(partidosResult.value);
    } else {
        mostrarErroresPorSeccion(['contenedor-partidos'], `No se pudieron cargar los partidos: ${partidosResult.reason.message}`);
    }

    // Clasificación
    if (equiposResult.status === 'fulfilled' && partidosResult.status === 'fulfilled') {
        renderizarTablaBackend(equiposResult.value, partidosResult.value);
    } else {
        const motivo = equiposResult.status === 'rejected' ? equiposResult.reason.message : partidosResult.reason.message;
        mostrarErroresPorSeccion(['tabla-cuerpo'], `No se pudo cargar la clasificación: ${motivo}`);
    }

    // Goleadores, asistentes y once inicial
    if (futbolistasResult.status === 'fulfilled') {
        const jugadores = futbolistasResult.value.filter(j => j.tipo === 'JUGADOR');
        renderizarOnceInicial(jugadores);
        estadoOnce(jugadores.length ? '' : 'El servidor no devolvió jugadores.');

        const goleadores = [...jugadores].sort((a, b) => (Number(b.goles) || 0) - (Number(a.goles) || 0));
        const asistentes = [...jugadores].sort((a, b) => (Number(b.asistencias) || 0) - (Number(a.asistencias) || 0));
        renderizarGoleadores(goleadores.map(j => ({
            player: { name: j.nombre },
            team: { name: j.id_equipo, shortName: j.id_equipo, crest: '' },
            goals: Number(j.goles) || 0
        })));
        renderizarAsistentes(asistentes.map(j => ({
            player: { name: j.nombre },
            team: { name: j.id_equipo, shortName: j.id_equipo, crest: '' },
            assists: Number(j.asistencias) || 0
        })));
    } else {
        const m = `No se pudieron cargar los futbolistas: ${futbolistasResult.reason.message}`;
        mostrarErroresPorSeccion(['tabla-goleadores', 'tabla-asistencias'], m);
        renderizarOnceInicial([]);
        estadoOnce(m);
    }

    // Datos que gestiona equipos.js (pestaña Jugadores y lista de partidos del formulario)
    if (typeof cargarJugadores === 'function') await cargarJugadores();
    if (typeof cargarPartidosLiga === 'function') await cargarPartidosLiga();
}

function activarModoOffline(nombre, recordar, motivo = '') {
    if (!MODO_DEMO_PERMITIDO) return;
    guardarSesion({
        modoOffline: true,
        usuario: { nombre: nombre || 'Demo', rol: 'ADMIN' },
        rol: 'ADMIN',
        nombre: nombre || 'Demo',
        expira: Date.now() + (recordar ? 28800000 : 3600000)
    }, recordar);

    document.getElementById('login-modal')?.classList.add('hidden');
    aplicarRoles('ADMIN');
    mostrarAviso(`${motivo ? motivo + ' ' : ''}${MENSAJE_DEMO}`);
    cargarDatosOffline();
}

// ==========================================
// LÓGICA DE ONCE INICIAL Y JORNADAS
// ==========================================
let jornadasDisponibles = [1];
let indiceJornada = 0;

const onceEjemplo = {
    PORTERO: [{ nombre: 'Thibaut Courtois', equipo: 'Real Madrid' }],
    DEFENSA: [
        { nombre: 'Dani Carvajal', equipo: 'Real Madrid' },
        { nombre: 'Antonio Rüdiger', equipo: 'Real Madrid' },
        { nombre: 'Ronald Araújo', equipo: 'FC Barcelona' },
        { nombre: 'Alejandro Balde', equipo: 'FC Barcelona' }
    ],
    CENTROCAMPISTA: [
        { nombre: 'Federico Valverde', equipo: 'Real Madrid' },
        { nombre: 'Pedri', equipo: 'FC Barcelona' },
        { nombre: 'Isco', equipo: 'Real Betis' }
    ],
    DELANTERO: [
        { nombre: 'Vinícius Júnior', equipo: 'Real Madrid' },
        { nombre: 'Kylian Mbappé', equipo: 'Real Madrid' },
        { nombre: 'Lamine Yamal', equipo: 'FC Barcelona' }
    ]
};

function normalizarPosicion(valor) {
    const p = String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    if (p.startsWith('PORT')) return 'PORTERO';
    if (p.startsWith('DEF') || p.includes('LATERAL') || p.includes('CENTRAL')) return 'DEFENSA';
    if (p.startsWith('CENTRO') || p.startsWith('MEDIO') || p.startsWith('MEDIA') || p.startsWith('VOL') || p.includes('MEDIOCAMP')) return 'CENTROCAMPISTA';
    if (p.startsWith('DEL') || p.startsWith('EXT') || p.startsWith('PUNTA')) return 'DELANTERO';
    return p;
}

function crearSlotJugador(jugador) {
    if (!jugador) return '<div class="slot-jugador"><strong>Por definir</strong><span>Sin jugador</span></div>';
    const stats = jugador.goles !== undefined ? `<small>${escaparTexto(jugador.goles)} G · ${escaparTexto(jugador.asistencias)} A</small>` : '';
    return `<div class="slot-jugador"><strong>${escaparTexto(jugador.nombre)}</strong><span>${escaparTexto(jugador.equipo || '')}</span>${stats}</div>`;
}

// Once ideal 1-4-3-3: los mejores de cada posición según goles + asistencias.
function renderizarOnceInicial(jugadores = []) {
    const limite = { PORTERO: 1, DEFENSA: 4, CENTROCAMPISTA: 3, DELANTERO: 3 };
    const selecciones = {};

    Object.keys(limite).forEach(posicion => {
        selecciones[posicion] = jugadores
            .filter(j => normalizarPosicion(j.posicion) === posicion)
            .sort((a, b) => ((Number(b.goles) || 0) + (Number(b.asistencias) || 0)) - ((Number(a.goles) || 0) + (Number(a.asistencias) || 0)))
            .slice(0, limite[posicion])
            .map(j => ({
                nombre: j.nombre,
                equipo: j.id_equipo,
                goles: Number(j.goles) || 0,
                asistencias: Number(j.asistencias) || 0
            }));
    });

    document.querySelectorAll('.linea-posiciones').forEach(linea => {
        const posicion = linea.dataset.posicion;
        linea.innerHTML = Array.from({ length: limite[posicion] || 0 }, (_, i) => crearSlotJugador(selecciones[posicion]?.[i])).join('');
    });
}

function obtenerJornadas(partidosLista) {
    const detectadas = partidosLista
        .map(p => Number(p.jornada ?? p.matchday ?? p.numero_jornada ?? p.jornada_numero))
        .filter(n => Number.isInteger(n) && n > 0);

    if (detectadas.length > 0) return [...new Set(detectadas)].sort((a, b) => a - b);

    return partidosLista.length > 0
        ? Array.from({ length: 38 }, (_, index) => index + 1)
        : [1];
}

// La BD no tiene campo "jornada": si no viene, se agrupan los partidos por orden de fecha,
// con (equipos / 2) partidos por jornada.
function asignarJornadas(lista) {
    const traeJornada = lista.some(p => p.jornada != null || p.matchday != null || p.numero_jornada != null || p.jornada_numero != null);
    if (traeJornada || lista.length === 0) return lista;

    const nombres = new Set();
    lista.forEach(p => { nombres.add(p.equipo_local); nombres.add(p.equipo_visitante); });
    const porJornada = Math.max(1, Math.floor(nombres.size / 2));

    return [...lista]
        .sort((a, b) => fechaISO(a.fecha).localeCompare(fechaISO(b.fecha)) || String(a.id_partido).localeCompare(String(b.id_partido)))
        .map((p, i) => ({ ...p, jornada: Math.floor(i / porJornada) + 1 }));
}

function actualizarJornadas(partidosLista = []) {
    partidosLista = asignarJornadas(partidosLista);
    window.partidosBackend = partidosLista;
    jornadasDisponibles = obtenerJornadas(partidosLista);
    if (jornadasDisponibles.length === 0) jornadasDisponibles = [1];

    indiceJornada = Math.min(indiceJornada, jornadasDisponibles.length - 1);
    mostrarJornadaActual(partidosLista);
}

function mostrarJornadaActual(partidosLista = []) {
    const jornada = jornadasDisponibles[indiceJornada];
    document.getElementById('jornada-actual').textContent = `Jornada ${jornada}`;
    document.getElementById('jornada-anterior').disabled = indiceJornada === 0;
    document.getElementById('jornada-siguiente').disabled = indiceJornada === jornadasDisponibles.length - 1;

    const tieneCampoJornada = partidosLista.some(p =>
        p.jornada != null || p.matchday != null || p.numero_jornada != null || p.jornada_numero != null
    );

    let partidosJornada;
    if (tieneCampoJornada) {
        partidosJornada = partidosLista.filter(p => {
            const numero = Number(p.jornada ?? p.matchday ?? p.numero_jornada ?? p.jornada_numero);
            return numero === jornada;
        });
    } else {
        const partidosPorJornada = 10;
        const inicio = (jornada - 1) * partidosPorJornada;
        partidosJornada = partidosLista.slice(inicio, inicio + partidosPorJornada);
    }

    if (partidosJornada.length > 0) {
        partidos = partidosJornada.map(p => ({
            id: p.id_partido,
            jornada,
            fecha: formatearFecha(p.fecha),
            golesLocal: p.goles_local,
            golesVisitante: p.goles_visitante,
            estadio: p.nombre_estadio || 'Estadio por confirmar',
            local: { nombre: p.equipo_local, escudo: mapaEscudos[p.equipo_local] || '' },
            visitante: { nombre: p.equipo_visitante, escudo: mapaEscudos[p.equipo_visitante] || '' }
        }));
        renderizarPartidos();
    } else {
        document.getElementById('contenedor-partidos').innerHTML = '<p class="cargando">No hay partidos registrados para esta jornada.</p>';
    }
}

const DATOS_OFFLINE = {
    equipos: [
        { nombre_equipo: 'Real Madrid', campeonatos_participados: 41, campeonatos_ganados: 36, mascota: 'El oso', provincia: 'Madrid' },
        { nombre_equipo: 'FC Barcelona', campeonatos_participados: 41, campeonatos_ganados: 28, mascota: 'Ratón', provincia: 'Barcelona' },
        { nombre_equipo: 'Atlético de Madrid', campeonatos_participados: 41, campeonatos_ganados: 11, mascota: 'Oso', provincia: 'Madrid' },
        { nombre_equipo: 'Athletic Club', campeonatos_participados: 41, campeonatos_ganados: 8, mascota: 'León', provincia: 'Vizcaya' },
        { nombre_equipo: 'Real Sociedad', campeonatos_participados: 38, campeonatos_ganados: 2, mascota: 'Txuri', provincia: 'Guipúzcoa' },
        { nombre_equipo: 'Real Betis', campeonatos_participados: 35, campeonatos_ganados: 1, mascota: 'Palmeras', provincia: 'Sevilla' },
        { nombre_equipo: 'Villarreal CF', campeonatos_participados: 25, campeonatos_ganados: 0, mascota: 'Marinerito', provincia: 'Castellón' },
        { nombre_equipo: 'Valencia CF', campeonatos_participados: 41, campeonatos_ganados: 6, mascota: 'Murciélago', provincia: 'Valencia' },
        { nombre_equipo: 'Sevilla FC', campeonatos_participados: 41, campeonatos_ganados: 1, mascota: 'Pajarito', provincia: 'Sevilla' },
        { nombre_equipo: 'Girona FC', campeonatos_participados: 5, campeonatos_ganados: 0, mascota: 'Tigre', provincia: 'Girona' }
    ],
    futbolistas: [
        { id_futbolista: 'JUG001', nombre: 'Thibaut Courtois', numero: 1, edad: 33, posicion: 'PORTERO', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 30, goles: 0, asistencias: 0, atajadas: 80, goles_encajados: 25 },
        { id_futbolista: 'JUG002', nombre: 'Dani Carvajal', numero: 2, edad: 33, posicion: 'DEFENSA', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 28, goles: 2, asistencias: 4, entradas: 40, bloqueos: 12 },
        { id_futbolista: 'JUG003', nombre: 'Antonio Rüdiger', numero: 22, edad: 32, posicion: 'DEFENSA', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 29, goles: 3, asistencias: 1, entradas: 35, bloqueos: 20 },
        { id_futbolista: 'JUG004', nombre: 'Ronald Araújo', numero: 4, edad: 26, posicion: 'DEFENSA', id_equipo: 'FC Barcelona', tipo: 'JUGADOR', partidos_jugados: 27, goles: 2, asistencias: 1, entradas: 38, bloqueos: 15 },
        { id_futbolista: 'JUG005', nombre: 'Alejandro Balde', numero: 3, edad: 21, posicion: 'DEFENSA', id_equipo: 'FC Barcelona', tipo: 'JUGADOR', partidos_jugados: 30, goles: 1, asistencias: 5, entradas: 42, bloqueos: 9 },
        { id_futbolista: 'JUG006', nombre: 'Federico Valverde', numero: 8, edad: 27, posicion: 'CENTROCAMPISTA', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 31, goles: 6, asistencias: 5, pases_completos: 900, intercepciones: 45 },
        { id_futbolista: 'JUG007', nombre: 'Pedri', numero: 8, edad: 22, posicion: 'CENTROCAMPISTA', id_equipo: 'FC Barcelona', tipo: 'JUGADOR', partidos_jugados: 29, goles: 4, asistencias: 8, pases_completos: 1100, intercepciones: 38 },
        { id_futbolista: 'JUG008', nombre: 'Isco', numero: 22, edad: 33, posicion: 'CENTROCAMPISTA', id_equipo: 'Real Betis', tipo: 'JUGADOR', partidos_jugados: 26, goles: 5, asistencias: 7, pases_completos: 700, intercepciones: 20 },
        { id_futbolista: 'JUG009', nombre: 'Vinícius Júnior', numero: 25, edad: 25, posicion: 'DELANTERO', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 30, goles: 15, asistencias: 7, tiros_puerta: 60 },
        { id_futbolista: 'JUG010', nombre: 'Kylian Mbappé', numero: 9, edad: 27, posicion: 'DELANTERO', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 31, goles: 18, asistencias: 4, tiros_puerta: 70 },
        { id_futbolista: 'JUG011', nombre: 'Lamine Yamal', numero: 19, edad: 18, posicion: 'DELANTERO', id_equipo: 'FC Barcelona', tipo: 'JUGADOR', partidos_jugados: 30, goles: 10, asistencias: 12, tiros_puerta: 48 },
        { id_futbolista: 'JUG012', nombre: 'Jan Oblak', numero: 13, edad: 33, posicion: 'PORTERO', id_equipo: 'Atlético de Madrid', tipo: 'JUGADOR', partidos_jugados: 30, goles: 0, asistencias: 0, atajadas: 90, goles_encajados: 28 },
        { id_futbolista: 'JUG013', nombre: 'Robert Lewandowski', numero: 9, edad: 37, posicion: 'DELANTERO', id_equipo: 'FC Barcelona', tipo: 'JUGADOR', partidos_jugados: 29, goles: 16, asistencias: 3, tiros_puerta: 65 },
        { id_futbolista: 'JUG014', nombre: 'Antoine Griezmann', numero: 7, edad: 35, posicion: 'DELANTERO', id_equipo: 'Atlético de Madrid', tipo: 'JUGADOR', partidos_jugados: 30, goles: 12, asistencias: 6, tiros_puerta: 50 },
        { id_futbolista: 'JUG015', nombre: 'Nico Williams', numero: 11, edad: 24, posicion: 'DELANTERO', id_equipo: 'Athletic Club', tipo: 'JUGADOR', partidos_jugados: 28, goles: 8, asistencias: 9, tiros_puerta: 40 },
        { id_futbolista: 'JUG016', nombre: 'Jules Koundé', numero: 23, edad: 27, posicion: 'DEFENSA', id_equipo: 'FC Barcelona', tipo: 'JUGADOR', partidos_jugados: 27, goles: 1, asistencias: 3, entradas: 33, bloqueos: 18 },
        { id_futbolista: 'JUG017', nombre: 'Aurélien Tchouaméni', numero: 18, edad: 26, posicion: 'CENTROCAMPISTA', id_equipo: 'Real Madrid', tipo: 'JUGADOR', partidos_jugados: 28, goles: 2, asistencias: 2, pases_completos: 850, intercepciones: 52 },
        { id_futbolista: 'JUG018', nombre: 'Mikel Oyarzabal', numero: 10, edad: 29, posicion: 'DELANTERO', id_equipo: 'Real Sociedad', tipo: 'JUGADOR', partidos_jugados: 29, goles: 11, asistencias: 4, tiros_puerta: 45 },
        { id_futbolista: 'ENT001', nombre: 'Carlo Ancelotti', numero: null, edad: 66, tipo: 'ENTRENADOR', id_equipo: 'Real Madrid', anios_exp: 30 },
        { id_futbolista: 'ENT002', nombre: 'Hansi Flick', numero: null, edad: 60, tipo: 'ENTRENADOR', id_equipo: 'FC Barcelona', anios_exp: 18 }
    ],
    usuarios: [
        { id: 1, nombre: 'admin', rol: 'ADMIN' },
        { id: 2, nombre: 'usuario', rol: 'USER' }
    ],
    estadios: [
        { nombre: 'Santiago Bernabéu', capacidad_max: 81044, audiencia_total: 0 },
        { nombre: 'Spotify Camp Nou', capacidad_max: 99354, audiencia_total: 0 },
        { nombre: 'Cívitas Metropolitano', capacidad_max: 70460, audiencia_total: 0 },
        { nombre: 'San Mamés', capacidad_max: 53289, audiencia_total: 0 },
        { nombre: 'Benito Villamarín', capacidad_max: 60721, audiencia_total: 0 }
    ],
    temporadas: [
        { id_temporada: 2026, fecha_inicio: '2026-01-01', fecha_fin: '2026-12-31' }
    ],
    estadisticas: [],
    partidos: []
};

function cargarDatosOffline() {
    // Los partidos se generan una sola vez (así los que se añadan desde Administración se conservan)
    if (DATOS_OFFLINE.partidos.length === 0) {
        for (let jornada = 1; jornada <= 38; jornada++) {
            for (let partido = 0; partido < 5; partido++) {
                const localIndex = ((jornada - 1) * 5 + partido) % DATOS_OFFLINE.equipos.length;
                const visitanteIndex = (localIndex + 5 + (jornada % 3)) % DATOS_OFFLINE.equipos.length;
                if (localIndex === visitanteIndex) continue;

                DATOS_OFFLINE.partidos.push({
                    id_partido: `J${jornada}P${partido + 1}`,
                    jornada,
                    fecha: `2026-${String(((jornada - 1) % 12) + 1).padStart(2, '0')}-${String(((jornada + partido) % 28) + 1).padStart(2, '0')}`,
                    nombre_estadio: 'Estadio por confirmar',
                    id_temporada: 2026,
                    equipo_local: DATOS_OFFLINE.equipos[localIndex].nombre_equipo,
                    equipo_visitante: DATOS_OFFLINE.equipos[visitanteIndex].nombre_equipo,
                    goles_local: (jornada + partido) % 4,
                    goles_visitante: (jornada * 2 + partido) % 4
                });
            }
        }
    }

    const jugadores = DATOS_OFFLINE.futbolistas.filter(j => j.tipo === 'JUGADOR');
    window.partidosBackend = DATOS_OFFLINE.partidos;

    renderizarTablaBackend(DATOS_OFFLINE.equipos, DATOS_OFFLINE.partidos);
    actualizarJornadas(DATOS_OFFLINE.partidos);
    renderizarOnceInicial(jugadores);
    estadoOnce('');

    renderizarGoleadores([...jugadores]
        .sort((a, b) => b.goles - a.goles)
        .map(j => ({ player: { name: j.nombre }, team: { name: j.id_equipo, shortName: j.id_equipo, crest: '' }, goals: j.goles })));
    renderizarAsistentes([...jugadores]
        .sort((a, b) => b.asistencias - a.asistencias)
        .map(j => ({ player: { name: j.nombre }, team: { name: j.id_equipo, shortName: j.id_equipo, crest: '' }, assists: j.asistencias })));

    // Pestaña Jugadores y datos de Administración (equipos.js)
    if (typeof cargarJugadores === 'function') cargarJugadores();
    if (typeof cargarPartidosLiga === 'function') cargarPartidosLiga();
}
