/* ===================================================================
   reportes.js — Reportes de "La Liga": vista previa, descarga en PDF y envío por correo
   Usa la API: GET /reportes/:tipo?formato=json|pdf&lang=es|en  y  POST /reportes/enviar
   Depende de script.js (ligaApi, escaparTexto, mensajeHttp...) y equipos.js (listaEquipos).
   =================================================================== */
(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const esc = valor => escaparTexto(valor);
    const MAX_MENSAJE = 1000;
    let iniciado = false;
    let temporadas = [];

    const tipo = () => $('reporte-tipo').value;
    const idioma = () => $('reporte-idioma').value;

    function estado(id, texto, error = false) {
        const el = $(id);
        if (!el) return;
        el.textContent = texto;
        el.classList.toggle('error-carga', error);
    }

    // ------------------------------------------------------------------
    // Parámetros según el reporte (con validación en el cliente)
    // ------------------------------------------------------------------
    const nombreEquipoExistente = nombre => {
        if (typeof listaEquipos === 'undefined' || !listaEquipos.length) return nombre;
        const buscado = nombre.toLowerCase();
        return listaEquipos.find(e => String(e.nombre_equipo).toLowerCase() === buscado)?.nombre_equipo;
    };

    function parametros() {
        const t = tipo();
        const p = {};
        const temporada = $('reporte-temporada').value;
        const equipo = $('reporte-equipo').value.trim();
        const rival = $('reporte-rival').value.trim();
        const desde = $('reporte-desde').value;
        const hasta = $('reporte-hasta').value;

        if (t === 'posiciones' && temporada) p.temporada = Number(temporada);

        if (t === 'estado-equipo') {
            if (!equipo) throw new Error('Indica el equipo del que quieres el reporte.');
            const real = nombreEquipoExistente(equipo);
            if (!real) throw new Error('Ese equipo no existe. Elige uno de la lista de sugerencias.');
            p.equipo = real;
            if (temporada) p.temporada = Number(temporada);
        }

        if (t === 'partidos') {
            if (temporada) p.temporada = Number(temporada);
            if (rival && !equipo) throw new Error('Para filtrar por rival debes indicar también el equipo.');
            if (equipo) {
                const real = nombreEquipoExistente(equipo);
                if (!real) throw new Error('Ese equipo no existe. Elige uno de la lista de sugerencias.');
                p.equipo = real;
            }
            if (rival) {
                const real = nombreEquipoExistente(rival);
                if (!real) throw new Error('El rival no existe. Elige uno de la lista de sugerencias.');
                p.rival = real;
            }
            if (desde && hasta && desde > hasta) throw new Error('La fecha "desde" no puede ser posterior a "hasta".');
            if (desde) p.desde = desde;
            if (hasta) p.hasta = hasta;
        }
        return p;
    }

    function actualizarCampos() {
        document.querySelectorAll('[data-reporte-param]').forEach(campo => {
            campo.classList.toggle('hidden', !campo.dataset.reporteParam.split(' ').includes(tipo()));
        });
        $('reporte-resultado').innerHTML = '';
        estado('reporte-estado', '');
    }

    // ------------------------------------------------------------------
    // Vista previa (JSON -> tablas)
    // ------------------------------------------------------------------
    const tabla = (columnas, filas) => filas.length
        ? `<table><thead><tr>${columnas.map(c => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${
            filas.map(f => `<tr>${columnas.map(c => `<td>${esc(c[1](f))}</td>`).join('')}</tr>`).join('')
        }</tbody></table>`
        : '<p>No hay datos para mostrar.</p>';

    const COLUMNAS_PARTIDOS = [
        ['Fecha', p => fechaISO(p.fecha)], ['Local', p => p.equipo_local], ['Resultado', p => `${p.goles_local} - ${p.goles_visitante}`],
        ['Visitante', p => p.equipo_visitante], ['Estadio', p => p.nombre_estadio ?? '—']
    ];

    const VISTAS = {
        posiciones: d => `<h4>${esc('Temporada')} ${esc(d.temporada.id_temporada)}</h4>` + tabla([
            ['Pos', f => f.posicion], ['Equipo', f => f.equipo], ['PJ', f => f.partidos_jugados], ['G', f => f.ganados], ['E', f => f.empatados],
            ['P', f => f.perdidos], ['GF', f => f.goles_favor], ['GC', f => f.goles_contra], ['DG', f => f.diferencia_goles], ['Pts', f => f.puntos]
        ], d.tabla),

        'all-stars': d => tabla([
            ['Posición', f => (window.traducirTexto ? window.traducirTexto(f.posicion) : f.posicion)], ['Jugador', f => f.nombre], ['Equipo', f => f.id_equipo],
            ['Nº', f => f.numero], ['Puntuación', f => f.puntuacion]
        ], d.jugadores),

        'estado-equipo': d => {
            const e = d.equipo, b = d.balance;
            const ficha = `<h4>${esc(e.nombre_equipo)}</h4><dl class="reporte-ficha">
                <dt>Provincia</dt><dd>${esc(e.provincia)}</dd>
                <dt>Mascota</dt><dd>${esc(e.mascota)}</dd>
                <dt>Campeonatos ganados</dt><dd>${esc(e.campeonatos_ganados)} / ${esc(e.campeonatos_participados)}</dd>
                <dt>Entrenador</dt><dd>${d.entrenador ? esc(d.entrenador.nombre) : 'Sin entrenador'}</dd>
                <dt>Máximo goleador</dt><dd>${d.goleador ? `${esc(d.goleador.nombre)} (${esc(d.goleador.goles)})` : '—'}</dd></dl>`;
            const balance = '<h4>Balance</h4>' + tabla([
                ['PJ', f => f.jugados], ['G', f => f.ganados], ['E', f => f.empatados], ['P', f => f.perdidos],
                ['GF', f => f.goles_favor], ['GC', f => f.goles_contra], ['DG', f => f.diferencia_goles], ['Pts', f => f.puntos]
            ], [b]);
            const plantilla = '<h4>Plantilla</h4>' + tabla([
                ['Nº', f => f.numero], ['Jugador', f => f.nombre], ['Posición', f => (window.traducirTexto ? window.traducirTexto(f.posicion) : f.posicion)],
                ['Goles', f => f.goles], ['Asistencias', f => f.asistencias]
            ], d.plantilla);
            return ficha + balance + plantilla + '<h4>Partidos</h4>' + tabla(COLUMNAS_PARTIDOS, d.partidos);
        },

        partidos: d => `<p class="reporte-total">Total: ${esc(d.total)}</p>` + tabla(COLUMNAS_PARTIDOS, d.partidos)
    };

    async function verReporte(evento) {
        evento.preventDefault();
        const contenedor = $('reporte-resultado');
        let p;
        try { p = parametros(); } catch (error) { estado('reporte-estado', error.message, true); return; }

        estado('reporte-estado', 'Generando reporte...');
        contenedor.innerHTML = '';
        try {
            const qs = new URLSearchParams({ ...p, formato: 'json', lang: idioma() });
            const response = await window.ligaApi.fetch(`/reportes/${tipo()}?${qs}`);
            if (!response.ok) throw await errorDeRespuesta(response);
            contenedor.innerHTML = VISTAS[tipo()](await response.json());
            estado('reporte-estado', '');
        } catch (error) {
            estado('reporte-estado', mensajeDeError(error), true);
        }
    }

    // ------------------------------------------------------------------
    // Descarga en PDF
    // ------------------------------------------------------------------
    async function descargarPdf() {
        let p;
        try { p = parametros(); } catch (error) { estado('reporte-estado', error.message, true); return; }

        const boton = $('reporte-pdf');
        boton.disabled = true;
        estado('reporte-estado', 'Generando PDF...');
        try {
            const qs = new URLSearchParams({ ...p, formato: 'pdf', lang: idioma() });
            const response = await window.ligaApi.fetch(`/reportes/${tipo()}?${qs}`);
            if (!response.ok) throw await errorDeRespuesta(response);

            const blob = await response.blob();
            const enlace = document.createElement('a');
            const url = URL.createObjectURL(blob);
            enlace.href = url;
            enlace.download = `reporte_${tipo()}_${new Date().toISOString().slice(0, 10)}.pdf`;
            document.body.appendChild(enlace);
            enlace.click();
            enlace.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 15000);
            estado('reporte-estado', 'PDF descargado correctamente.');
        } catch (error) {
            estado('reporte-estado', mensajeDeError(error), true);
        } finally {
            boton.disabled = false;
        }
    }

    // ------------------------------------------------------------------
    // Envío por correo
    // ------------------------------------------------------------------
    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    async function enviarCorreo(evento) {
        evento.preventDefault();
        const destinatario = $('correo-destinatario').value.trim().toLowerCase();
        const asunto = $('correo-asunto').value.trim();
        const mensaje = $('correo-mensaje').value.trim();

        let p;
        try {
            p = parametros();
            if (!destinatario) throw new Error('Escribe el correo del destinatario.');
            if (destinatario.length > 120) throw new Error('El correo es demasiado largo (máximo 120 caracteres).');
            if (!EMAIL.test(destinatario)) throw new Error('El correo del destinatario no es válido.');
            if (asunto.length > 120) throw new Error('El asunto no puede pasar de 120 caracteres.');
            if (/[\r\n]/.test(asunto)) throw new Error('El asunto no puede tener saltos de línea.');
            if (mensaje.length > MAX_MENSAJE) throw new Error('El mensaje no puede pasar de 1000 caracteres.');
        } catch (error) {
            estado('correo-estado', error.message, true);
            return;
        }

        const boton = $('form-correo').querySelector('button[type="submit"]');
        boton.disabled = true;
        estado('correo-estado', 'Enviando correo...');
        try {
            const response = await window.ligaApi.fetch('/reportes/enviar', {
                method: 'POST',
                body: JSON.stringify({
                    reporte: tipo(), parametros: p, destinatario, lang: idioma(),
                    ...(asunto ? { asunto } : {}), ...(mensaje ? { mensaje } : {})
                })
            });
            const data = await response.json().catch(() => ({}));
            if (response.status === 502) throw new Error('No se pudo enviar el correo: el servidor de correo no responde.');
            if (!response.ok) throw new Error(mensajeHttp(response.status, data.message, '', data.errors));
            estado('correo-estado', `Correo enviado a ${data.destinatario} con el archivo ${data.archivo}.`);
        } catch (error) {
            estado('correo-estado', mensajeDeError(error), true);
        } finally {
            boton.disabled = false;
        }
    }

    // ------------------------------------------------------------------
    // Carga inicial (temporadas y sugerencias de equipos) al abrir la pestaña
    // ------------------------------------------------------------------
    async function llenarOpciones() {
        try {
            const response = await window.ligaApi.fetch('/temporadas');
            if (!response.ok) throw await errorDeRespuesta(response);
            temporadas = await response.json();
            $('reporte-temporada').innerHTML = '<option value="">Sin especificar</option>' +
                temporadas.map(t => `<option value="${esc(t.id_temporada)}">${esc(t.id_temporada)} (${esc(fechaISO(t.fecha_inicio))} → ${esc(fechaISO(t.fecha_fin))})</option>`).join('');
        } catch (error) {
            estado('reporte-estado', mensajeDeError(error), true);
        }
        if (typeof listaEquipos !== 'undefined' && listaEquipos.length) {
            $('lista-equipos-reporte').innerHTML = listaEquipos.map(e => `<option value="${esc(e.nombre_equipo)}"></option>`).join('');
        }
    }

    function iniciar() {
        if (iniciado || !window.ligaApi.getSession()?.token) return;
        iniciado = true;
        $('reporte-idioma').value = window.ligaIdioma || 'es';
        actualizarCampos();
        llenarOpciones();
    }

    document.addEventListener('DOMContentLoaded', () => {
        if (!$('form-reporte')) return;
        $('reporte-tipo').addEventListener('change', actualizarCampos);
        $('form-reporte').addEventListener('submit', verReporte);
        $('reporte-pdf').addEventListener('click', descargarPdf);
        $('form-correo').addEventListener('submit', enviarCorreo);
        $('correo-mensaje').addEventListener('input', () => {
            $('correo-contador').textContent = `${$('correo-mensaje').value.length} / ${MAX_MENSAJE}`;
        });
        actualizarCampos();
        window.addEventListener('liga:seccion', evento => { if (evento.detail === 'reportes') iniciar(); });
        // Al cerrar sesión se descarta lo cargado, para que otro usuario no vea datos anteriores
        window.addEventListener('liga:sesion-cerrada', () => { iniciado = false; $('reporte-resultado').innerHTML = ''; });
    });
})();
