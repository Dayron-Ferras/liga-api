// BACKEND_URL ya se declara en script.js (ambos son scripts clásicos y comparten ámbito global).

function apiFetch(ruta, opciones = {}) {
    if (window.ligaApi) return window.ligaApi.fetch(ruta, opciones);

    const session = JSON.parse(localStorage.getItem('ligaSession') || sessionStorage.getItem('ligaSession') || 'null');
    const headers = new Headers(opciones.headers || {});
    if (session?.token) headers.set('Authorization', `Bearer ${session.token}`);
    if (opciones.body) headers.set('Content-Type', 'application/json');
    return fetch(`${BACKEND_URL}${ruta}`, { ...opciones, headers });
}

let listaJugadores = [];
let listaEquipos = [];
let partidosLiga = [];
let cargaJugadoresFallida = false;

function escaparHtml(valor) {
    return String(valor ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

async function mostrarDetalleEquipo(id) {
    const ventana = document.getElementById('ventana-detalle-equipo');
    const contenido = document.getElementById('contenido-detalle-equipo');
    if (!ventana || !contenido) return;

    contenido.innerHTML = '<p class="cargando">Cargando datos del equipo...</p>';

    if (typeof ventana.showModal === 'function') {
        if (!ventana.open) ventana.showModal();
    } else {
        ventana.setAttribute('open', '');
    }

    const aviso = [];
    let equipo = null;
    let jugadores = [];

    if (demoActivo()) {
        // Modo demostración: datos locales, sin llamar al backend
        equipo = DATOS_OFFLINE.equipos.find(e => e.nombre_equipo === id) || { nombre_equipo: id };
        jugadores = DATOS_OFFLINE.futbolistas.filter(j => j.tipo === 'JUGADOR' && j.id_equipo === equipo.nombre_equipo);
    } else {
        // 1) Datos del equipo (si falla, se usan los de la lista ya cargada)
        try {
            const response = await apiFetch(`/equipos/${encodeURIComponent(id)}`);
            if (!response.ok) throw await errorDeRespuesta(response, 'Detalle del equipo');
            equipo = await response.json();
        } catch (error) {
            console.error(error);
            equipo = listaEquipos.find(e => e.nombre_equipo === id) || { nombre_equipo: id };
            aviso.push(mensajeDeError(error));
        }

        // 2) Plantilla (si falla, se usan los jugadores ya cargados)
        try {
            const jugadoresResponse = await apiFetch(`/futbolistas?tipo=JUGADOR&equipo=${encodeURIComponent(equipo.nombre_equipo)}`);
            if (!jugadoresResponse.ok) throw await errorDeRespuesta(jugadoresResponse, 'Plantilla');
            jugadores = await jugadoresResponse.json();
        } catch (error) {
            console.error(error);
            jugadores = listaJugadores.filter(j => j.equipo_nombre === equipo.nombre_equipo);
            aviso.push(mensajeDeError(error) + (jugadores.length ? ' Se muestra la plantilla ya cargada.' : ''));
        }
    }

    const dato = valor => (valor === undefined || valor === null || valor === '') ? 'No disponible' : valor;

    contenido.innerHTML = `
        <button type="button" id="cerrar-detalle-equipo" class="cerrar-detalle" aria-label="Cerrar detalle">×</button>
        <div class="detalle-cabecera">
            <div>
                ${equipo.imagen_url ? `<img class="escudo-detalle" src="${escaparHtml(urlImagen(equipo.imagen_url))}" alt="" onerror="this.remove()">` : ''}
                <h3 id="titulo-detalle-equipo">${escaparHtml(equipo.nombre_equipo)}</h3>
                <p><strong>Provincia:</strong> ${escaparHtml(dato(equipo.provincia))}</p>
                <p><strong>Mascota:</strong> ${escaparHtml(dato(equipo.mascota))}</p>
                <p><strong>Campeonatos:</strong> ${escaparHtml(dato(equipo.campeonatos_ganados))} ganados / ${escaparHtml(dato(equipo.campeonatos_participados))} participados</p>
            </div>
        </div>
        ${aviso.map(m => `<p class="error-carga">${escaparHtml(m)}</p>`).join('')}
        <h4>Plantilla</h4>
        <div class="grid-jugadores-detalle">
            ${equiposSinJugadores(jugadores)}
        </div>
    `;

    document.getElementById('cerrar-detalle-equipo')?.addEventListener('click', cerrarVentanaEquipo);
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('ventana-detalle-equipo')?.addEventListener('close', () => {
        document.querySelectorAll('#tabla-cuerpo tr').forEach(f => f.classList.remove('seleccionada'));
    });
});

function cerrarVentanaEquipo() {
    const ventana = document.getElementById('ventana-detalle-equipo');
    if (!ventana) return;
    if (typeof ventana.close === 'function') ventana.close();
    else ventana.removeAttribute('open');

    document.querySelectorAll('#tabla-cuerpo tr').forEach(fila => fila.classList.remove('seleccionada'));
}

function equiposSinJugadores(jugadores) {
    if (!jugadores || jugadores.length === 0) {
        return '<p>No hay jugadores registrados para este equipo.</p>';
    }

    return jugadores.map(jugador => `
        <article class="tarjeta-jugador">
            <strong>${escaparHtml(jugador.nombre)}</strong>
            <span>${escaparHtml(jugador.posicion || 'Posición desconocida')}</span>
            <small>${jugador.goles !== undefined
                ? `${escaparHtml(jugador.goles)} G · ${escaparHtml(jugador.asistencias ?? 0)} A`
                : escaparHtml(jugador.nacionalidad || 'Nacionalidad desconocida')}</small>
        </article>
    `).join('');
}

async function cargarJugadores() {
    const contenedor = document.getElementById('contenedor-jugadores');
    if (!contenedor) return;

    contenedor.innerHTML = '<p class="cargando">Cargando jugadores...</p>';

    try {
        let futbolistas;

        if (demoActivo()) {
            listaEquipos = DATOS_OFFLINE.equipos;
            futbolistas = DATOS_OFFLINE.futbolistas.filter(j => j.tipo === 'JUGADOR');
        } else {
            if (!window.ligaApi.getSession()?.token) {
                throw new Error('No hay una sesión validada con el servidor: inicia sesión con una cuenta válida para ver los jugadores.');
            }
            const equiposResponse = await apiFetch('/equipos');
            if (!equiposResponse.ok) throw await errorDeRespuesta(equiposResponse, 'Equipos');
            listaEquipos = await equiposResponse.json();

            const jugadoresResponse = await apiFetch('/futbolistas?tipo=JUGADOR');
            if (!jugadoresResponse.ok) throw await errorDeRespuesta(jugadoresResponse, 'Jugadores');
            futbolistas = await jugadoresResponse.json();
        }

        listaJugadores = futbolistas.map(jugador => ({
            id: jugador.id_futbolista,
            nombre: jugador.nombre,
            posicion: jugador.posicion,
            goles: jugador.goles,
            asistencias: jugador.asistencias,
            numero: jugador.numero,
            edad: jugador.edad,
            equipo_id: jugador.id_equipo,
            equipo_nombre: jugador.id_equipo,
            imagen: jugador.imagen_url
        }));

        cargaJugadoresFallida = false;
        llenarFiltros();
        renderizarJugadores();
    } catch (error) {
        cargaJugadoresFallida = true;
        contenedor.innerHTML = `<p class="error-carga">No se pudieron cargar los jugadores: ${escaparHtml(mensajeDeError(error))}</p>`;
        listaEquipos = [];
        listaJugadores = [];
        console.error(error);
    }
}

function llenarFiltros() {
    const posicionSelect = document.getElementById('buscar-posicion');
    const equipoSelect = document.getElementById('buscar-equipo');

    const posiciones = [...new Set(listaJugadores
        .map(jugador => jugador.posicion)
        .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

    posicionSelect.innerHTML = '<option value="">Todas las posiciones</option>' +
        posiciones.map(posicion => `<option value="${escaparHtml(posicion)}">${escaparHtml(posicion)}</option>`).join('');

    equipoSelect.innerHTML = '<option value="">Todos los equipos</option>' +
        listaEquipos.map(equipo => {
            const nombre = equipo.nombre_equipo;
            return `<option value="${escaparHtml(nombre)}">${escaparHtml(nombre)}</option>`;
        }).join('');
}

function renderizarJugadores() {
    if (cargaJugadoresFallida) return; // se mantiene el mensaje de error
    const contenedor = document.getElementById('contenedor-jugadores');
    const nombre = document.getElementById('buscar-nombre').value.trim().toLocaleLowerCase('es');
    const posicion = document.getElementById('buscar-posicion').value;
    const equipoId = document.getElementById('buscar-equipo').value;

    const filtrados = listaJugadores.filter(jugador => {
        const coincideNombre = !nombre || jugador.nombre?.toLocaleLowerCase('es').includes(nombre);
        const coincidePosicion = !posicion || jugador.posicion === posicion;
        const coincideEquipo = !equipoId || String(jugador.equipo_id) === equipoId;
        return coincideNombre && coincidePosicion && coincideEquipo;
    });

    if (filtrados.length === 0) {
        contenedor.innerHTML = '<p>No hay jugadores que coincidan con los filtros.</p>';
        return;
    }

    contenedor.innerHTML = filtrados.map(jugador => `
        <article class="tarjeta-jugador tarjeta-jugador-buscador">
            ${jugador.imagen ? `<img class="foto-jugador" src="${escaparHtml(urlImagen(jugador.imagen))}" alt="${escaparHtml(jugador.nombre)}" loading="lazy" onerror="this.remove()">` : ''}
            <strong>${escaparHtml(jugador.nombre)}</strong>
            <span>${escaparHtml(jugador.posicion || 'Posición desconocida')}${jugador.numero ? ` · dorsal ${escaparHtml(jugador.numero)}` : ''}</span>
            <small>${escaparHtml(jugador.equipo_nombre || 'Equipo desconocido')}${jugador.edad ? ` · ${escaparHtml(jugador.edad)} años` : ''}</small>
            ${jugador.goles !== undefined ? `<small>${escaparHtml(jugador.goles)} G · ${escaparHtml(jugador.asistencias ?? 0)} A</small>` : ''}
        </article>
    `).join('');
}

function obtenerId(objeto, nombres) {
    for (const nombre of nombres) {
        if (objeto?.[nombre] !== undefined && objeto[nombre] !== null) return String(objeto[nombre]);
    }
    return '';
}

function datosPartido(partido) {
    const local = partido.equipo_local_id ?? partido.local_id ?? partido.homeTeamId
        ?? partido.equipo_local?.id ?? partido.local?.id;
    const visitante = partido.equipo_visitante_id ?? partido.visitante_id ?? partido.awayTeamId
        ?? partido.equipo_visitante?.id ?? partido.visitante?.id;

    return {
        jornada: Number(partido.jornada ?? partido.matchday ?? partido.numero_jornada ?? 0),
        local: local === undefined || local === null ? '' : String(local),
        visitante: visitante === undefined || visitante === null ? '' : String(visitante)
    };
}

async function cargarPartidosLiga() {
    if (demoActivo()) {
        partidosLiga = DATOS_OFFLINE.partidos;
        return;
    }
    try {
        const response = await apiFetch('/partidos');
        if (!response.ok) throw await errorDeRespuesta(response, 'Partidos');
        partidosLiga = await response.json();
    } catch (error) {
        partidosLiga = [];
        console.warn('No se pudieron cargar los partidos existentes:', mensajeDeError(error));
    }
}

async function cargarOpcionesPartido() {
    llenarSelectoresPartidos();

    const temporadaSelect = document.getElementById('partido-temporada');
    const estadioSelect = document.getElementById('partido-estadio');
    const estado = document.getElementById('estado-partidos');

    if (demoActivo()) {
        if (temporadaSelect) temporadaSelect.innerHTML = '<option value="">Selecciona una temporada</option>' +
            DATOS_OFFLINE.temporadas.map(t => `<option value="${escaparHtml(t.id_temporada)}" data-inicio="${fechaISO(t.fecha_inicio)}" data-fin="${fechaISO(t.fecha_fin)}">${escaparHtml(t.id_temporada)} (${fechaISO(t.fecha_inicio)} a ${fechaISO(t.fecha_fin)})</option>`).join('');
        if (estadioSelect) estadioSelect.innerHTML = '<option value="">Selecciona un estadio</option>' +
            DATOS_OFFLINE.estadios.map(e => `<option value="${escaparHtml(e.nombre)}">${escaparHtml(e.nombre)}</option>`).join('');
        return;
    }

    try {
        const [temporadasResponse, estadiosResponse] = await Promise.all([
            apiFetch('/temporadas'),
            apiFetch('/estadios')
        ]);

        if (!temporadasResponse.ok) throw await errorDeRespuesta(temporadasResponse, 'Temporadas');
        if (!estadiosResponse.ok) throw await errorDeRespuesta(estadiosResponse, 'Estadios');

        const temporadas = await temporadasResponse.json();
        const estadios = await estadiosResponse.json();

        temporadaSelect.innerHTML = '<option value="">Selecciona una temporada</option>' +
            temporadas.map(t => `<option value="${escaparHtml(t.id_temporada)}" data-inicio="${fechaISO(t.fecha_inicio)}" data-fin="${fechaISO(t.fecha_fin)}">${escaparHtml(t.id_temporada)} (${fechaISO(t.fecha_inicio)} a ${fechaISO(t.fecha_fin)})</option>`).join('');
        estadioSelect.innerHTML = '<option value="">Selecciona un estadio</option>' +
            estadios.map(e => `<option value="${escaparHtml(e.nombre)}">${escaparHtml(e.nombre)}</option>`).join('');
    } catch (error) {
        const mensaje = mensajeDeError(error);
        if (temporadaSelect) temporadaSelect.innerHTML = '<option value="">No disponible</option>';
        if (estadioSelect) estadioSelect.innerHTML = '<option value="">No disponible</option>';
        if (estado) estado.textContent = `No se pudieron cargar temporadas y estadios: ${mensaje}`;
        console.warn(mensaje);
    }
}

function llenarSelectoresPartidos() {
    const selectLocal = document.getElementById('partido-equipo-local');
    const selectVisitante = document.getElementById('partido-equipo-visitante');
    if (!selectLocal || !selectVisitante) return;

    const equipos = (listaEquipos.length === 0 && demoActivo()) ? DATOS_OFFLINE.equipos : listaEquipos;

    if (equipos.length === 0) {
        const sinDatos = '<option value="">No hay equipos disponibles (revisa la conexión con el backend)</option>';
        selectLocal.innerHTML = sinDatos;
        selectVisitante.innerHTML = sinDatos;
        return;
    }

    const opciones = equipos.map(e => {
        const nombre = e.nombre_equipo;
        return `<option value="${escaparHtml(nombre)}">${escaparHtml(nombre)}</option>`;
    }).join('');

    selectLocal.innerHTML = '<option value="">Selecciona el equipo local</option>' + opciones;
    selectVisitante.innerHTML = '<option value="">Selecciona el equipo visitante</option>' + opciones;
}

document.addEventListener('DOMContentLoaded', () => {
    // El alta, edición y baja de partidos la gestiona admin.js (pestaña "Partidos").
    // Al cancelar/limpiar el formulario se vuelven a habilitar los equipos que el otro selector había bloqueado.
    document.getElementById('form-nuevo-partido')?.addEventListener('reset', () => {
        ['partido-equipo-local', 'partido-equipo-visitante'].forEach(id =>
            Array.from(document.getElementById(id)?.options || []).forEach(opcion => { opcion.disabled = false; }));
    });

    document.getElementById('partido-equipo-local')?.addEventListener('change', event => {
        const visitante = document.getElementById('partido-equipo-visitante');
        if (!visitante) return;
        Array.from(visitante.options).forEach(opcion => {
            opcion.disabled = Boolean(opcion.value) && opcion.value === event.target.value;
        });
    });

    document.getElementById('partido-equipo-visitante')?.addEventListener('change', event => {
        const local = document.getElementById('partido-equipo-local');
        if (!local) return;
        Array.from(local.options).forEach(opcion => {
            opcion.disabled = Boolean(opcion.value) && opcion.value === event.target.value;
        });
    });

    // Filtros de la pestaña Jugadores
    const filtros = document.getElementById('filtros-jugadores');
    filtros?.addEventListener('input', renderizarJugadores);
    filtros?.addEventListener('change', renderizarJugadores);
    filtros?.addEventListener('reset', () => window.setTimeout(renderizarJugadores, 0));

    // Autocompletado del nombre: las sugerencias se piden al backend (?q=) mientras se escribe
    const buscador = document.getElementById('buscar-nombre');
    const sugerencias = document.getElementById('sugerencias-jugadores');
    let temporizador = null;
    let controlador = null;
    buscador?.addEventListener('input', () => {
        window.clearTimeout(temporizador);
        const texto = buscador.value.trim();
        if (texto.length < 2 || !window.ligaApi?.getSession()?.token || demoActivo()) {
            if (sugerencias) sugerencias.innerHTML = '';
            return;
        }
        temporizador = window.setTimeout(async () => {
            if (controlador) controlador.abort();
            controlador = new AbortController();
            try {
                const response = await apiFetch(`/futbolistas?tipo=JUGADOR&q=${encodeURIComponent(texto)}`, { signal: controlador.signal });
                if (!response.ok) return;
                const nombres = [...new Set((await response.json()).map(j => j.nombre))].slice(0, 8);
                sugerencias.innerHTML = nombres.map(nombre => `<option value="${escaparHtml(nombre)}"></option>`).join('');
            } catch { /* petición cancelada o sin conexión: simplemente no hay sugerencias */ }
        }, 250);
    });

    // Clic en una fila de la clasificación -> detalle del equipo
    document.getElementById('tabla-cuerpo')?.addEventListener('click', event => {
        const fila = event.target.closest('tr[data-equipo-id]');
        if (!fila) return;
        document.querySelectorAll('#tabla-cuerpo tr').forEach(f => f.classList.remove('seleccionada'));
        fila.classList.add('seleccionada');
        mostrarDetalleEquipo(fila.dataset.equipoId);
    });

    // Los jugadores se cargan tras el login (desde cargarDatosRealesDesdeLiga) o aquí si ya hay sesión.
    if (window.ligaApi?.getSession()?.token) cargarJugadores();
});
