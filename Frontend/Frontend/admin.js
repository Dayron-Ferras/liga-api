/* ===================================================================
   admin.js — Gestión administrativa de "La Liga"
   Paneles: usuarios, equipos, estadios, temporadas, jugadores,
   entrenadores, estadísticas por partido y cambio de contraseña.

   - Con backend: usa la API REST (GET / POST / PATCH / DELETE) con el JWT.
   - En modo demostración (sin backend): trabaja sobre DATOS_OFFLINE en memoria.
   Depende de script.js y equipos.js (se cargan antes).
   =================================================================== */
(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const esc = valor => escaparTexto(valor);
    const sesionActual = () => window.ligaApi.getSession();
    const esAdmin = () => sesionActual()?.rol === 'ADMIN';
    const numero = id => Number($(id).value);

    // ------------------------------------------------------------------
    // Acceso a la API
    // ------------------------------------------------------------------
    async function admApi(ruta, metodo = 'GET', cuerpo = null) {
        if (!sesionActual()?.token) {
            throw new Error('No hay una sesión validada con el servidor: inicia sesión con una cuenta de administrador.');
        }
        const response = await apiFetch(ruta, { method: metodo, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
        if (!response.ok) throw await errorDeRespuesta(response);
        return response.status === 204 ? true : response.json();
    }

    // ------------------------------------------------------------------
    // Repositorios: misma interfaz para API real y para modo demostración
    // ------------------------------------------------------------------
    function repoDemo(o) {
        const datos = () => DATOS_OFFLINE[o.coleccion];
        const unico = o.unicoProp || o.claveProp;
        const mismo = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
        const buscar = clave => datos().find(x => String(x[o.claveProp]) === String(clave));

        return {
            listar: async () => datos().filter(o.filtro || (() => true)).map(x => ({ ...x })),

            crear: async cuerpo => {
                if (datos().some(x => mismo(x[unico], cuerpo[unico]))) {
                    throw new Error(`Conflicto: ya existe ${o.entidad} con ese ${unico.replace('_', ' ')}.`);
                }
                o.validarGuardar?.(cuerpo, null);
                const nuevo = { ...cuerpo };
                delete nuevo.contrasena;
                datos().push(o.alCrear ? o.alCrear(nuevo) : nuevo);
                return true;
            },

            actualizar: async (clave, cuerpo) => {
                const fila = buscar(clave);
                if (!fila) throw new Error('El recurso no existe.');
                if (cuerpo[unico] !== undefined && !mismo(cuerpo[unico], fila[unico]) &&
                    datos().some(x => mismo(x[unico], cuerpo[unico]))) {
                    throw new Error(`Conflicto: ya existe ${o.entidad} con ese ${unico.replace('_', ' ')}.`);
                }
                o.validarGuardar?.(cuerpo, fila);
                o.alActualizar?.(fila, cuerpo);
                const cambios = { ...cuerpo };
                delete cambios.contrasena;
                Object.assign(fila, cambios);
                return true;
            },

            eliminar: async clave => {
                const fila = buscar(clave);
                if (!fila) throw new Error('El recurso no existe.');
                o.validarEliminar?.(fila);
                datos().splice(datos().indexOf(fila), 1);
                return true;
            }
        };
    }

    function crearRepo(o) {
        const demo = repoDemo(o);
        const real = {
            listar: () => admApi(o.listarRuta || o.base),
            crear: cuerpo => admApi(o.base, 'POST', cuerpo),
            actualizar: (clave, cuerpo) => admApi(`${o.base}/${encodeURIComponent(clave)}`, 'PATCH', cuerpo),
            eliminar: clave => admApi(`${o.base}/${encodeURIComponent(clave)}`, 'DELETE')
        };
        const elegir = metodo => (...args) => (demoActivo() ? demo : real)[metodo](...args);
        return { listar: elegir('listar'), crear: elegir('crear'), actualizar: elegir('actualizar'), eliminar: elegir('eliminar') };
    }

    const partidosDemo = () => DATOS_OFFLINE.partidos;
    const administradoresDemo = () => DATOS_OFFLINE.usuarios.filter(u => u.rol === 'ADMIN').length;

    const repos = {
        usuarios: crearRepo({
            base: '/usuarios', coleccion: 'usuarios', claveProp: 'id', unicoProp: 'nombre', entidad: 'un usuario',
            alCrear: u => ({ ...u, id: Math.max(0, ...DATOS_OFFLINE.usuarios.map(x => x.id)) + 1 }),
            validarGuardar: (cuerpo, fila) => {
                if (fila?.rol === 'ADMIN' && cuerpo.rol === 'USER' && administradoresDemo() <= 1) {
                    throw new Error('Conflicto: siempre debe existir al menos un administrador.');
                }
            },
            validarEliminar: fila => {
                const yo = String(sesionActual()?.nombre || '').toLowerCase();
                if (String(fila.nombre).toLowerCase() === yo) throw new Error('No puedes eliminar tu propia cuenta.');
                if (fila.rol === 'ADMIN' && administradoresDemo() <= 1) {
                    throw new Error('Conflicto: siempre debe existir al menos un administrador.');
                }
            }
        }),

        equipos: crearRepo({
            base: '/equipos', coleccion: 'equipos', claveProp: 'nombre_equipo', entidad: 'un equipo',
            alActualizar: (fila, cuerpo) => {
                const viejo = fila.nombre_equipo;
                const nuevo = cuerpo.nombre_equipo;
                if (nuevo && nuevo !== viejo) {
                    partidosDemo().forEach(p => {
                        if (p.equipo_local === viejo) p.equipo_local = nuevo;
                        if (p.equipo_visitante === viejo) p.equipo_visitante = nuevo;
                    });
                    DATOS_OFFLINE.futbolistas.forEach(f => { if (f.id_equipo === viejo) f.id_equipo = nuevo; });
                }
            },
            validarEliminar: fila => {
                if (partidosDemo().some(p => p.equipo_local === fila.nombre_equipo || p.equipo_visitante === fila.nombre_equipo)) {
                    throw new Error('Conflicto: el equipo tiene partidos registrados y no se puede eliminar.');
                }
            }
        }),

        estadios: crearRepo({
            base: '/estadios', coleccion: 'estadios', claveProp: 'nombre', entidad: 'un estadio',
            alActualizar: (fila, cuerpo) => {
                if (cuerpo.nombre && cuerpo.nombre !== fila.nombre) {
                    partidosDemo().forEach(p => { if (p.nombre_estadio === fila.nombre) p.nombre_estadio = cuerpo.nombre; });
                }
            },
            validarEliminar: fila => {
                if (partidosDemo().some(p => p.nombre_estadio === fila.nombre)) {
                    throw new Error('Conflicto: el estadio tiene partidos asociados y no se puede eliminar.');
                }
            }
        }),

        temporadas: crearRepo({
            base: '/temporadas', coleccion: 'temporadas', claveProp: 'id_temporada', entidad: 'una temporada',
            validarEliminar: fila => {
                if (partidosDemo().some(p => Number(p.id_temporada) === Number(fila.id_temporada))) {
                    throw new Error('Conflicto: la temporada tiene partidos asociados y no se puede eliminar.');
                }
            }
        }),

        jugadores: crearRepo({
            base: '/jugadores', listarRuta: '/futbolistas?tipo=JUGADOR', coleccion: 'futbolistas', claveProp: 'id_futbolista',
            filtro: f => f.tipo === 'JUGADOR', entidad: 'un futbolista',
            alCrear: j => ({ ...j, tipo: 'JUGADOR' }),
            validarGuardar: (cuerpo, fila) => {
                const equipo = cuerpo.id_equipo ?? fila?.id_equipo;
                const dorsal = cuerpo.numero ?? fila?.numero;
                if (DATOS_OFFLINE.futbolistas.some(j => j.tipo === 'JUGADOR' && j !== fila && j.id_equipo === equipo && Number(j.numero) === Number(dorsal))) {
                    throw new Error('El número de camiseta ya está en uso en ese equipo.');
                }
            },
            validarEliminar: fila => {
                if (DATOS_OFFLINE.estadisticas.some(e => e.id_futbolista === fila.id_futbolista)) {
                    throw new Error('Conflicto: el jugador tiene estadísticas registradas en partidos y no se puede eliminar.');
                }
            }
        }),

        entrenadores: crearRepo({
            base: '/entrenadores', listarRuta: '/futbolistas?tipo=ENTRENADOR', coleccion: 'futbolistas', claveProp: 'id_futbolista',
            filtro: f => f.tipo === 'ENTRENADOR', entidad: 'un futbolista',
            alCrear: e => ({ ...e, tipo: 'ENTRENADOR' })
        }),

        partidos: crearRepo({
            base: '/partidos', coleccion: 'partidos', claveProp: 'id_partido', entidad: 'un partido'
        })
    };

    // ------------------------------------------------------------------
    // Refrescos compartidos
    // ------------------------------------------------------------------
    async function refrescarSelectsEquipos() {
        let equipos = [];
        try { equipos = await repos.equipos.listar(); } catch { /* el error se muestra en el panel de equipos */ }
        const opciones = equipos.length
            ? equipos.map(e => `<option value="${esc(e.nombre_equipo)}">${esc(e.nombre_equipo)}</option>`).join('')
            : '<option value="">No hay equipos disponibles</option>';
        ['jugador-equipo', 'entrenador-equipo'].forEach(id => {
            const select = $(id);
            if (!select) return;
            const previo = select.value;
            select.innerHTML = opciones;
            if (previo) select.value = previo;
        });
    }

    async function refrescarVistasPublicas() {
        try {
            if (demoActivo()) cargarDatosOffline();
            else await cargarDatosRealesDesdeLiga();
        } catch (error) {
            console.warn('No se pudieron refrescar las vistas:', mensajeDeError(error));
        }
    }

    // Cambios en equipos / estadios / temporadas: se actualizan selects y formulario de partidos
    async function despuesDeCambiarCatalogo() {
        await refrescarSelectsEquipos();
        if (typeof cargarJugadores === 'function') await cargarJugadores();
        if (typeof cargarOpcionesPartido === 'function') await cargarOpcionesPartido();
        await refrescarVistasPublicas();
    }

    // ------------------------------------------------------------------
    // Subida de imágenes (equipos, futbolistas y estadios): PUT/DELETE .../imagen
    // ------------------------------------------------------------------
    const FORMATOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp'];
    const MAX_IMAGEN = 2 * 1024 * 1024;

    function errorDeImagen(archivo) {
        if (!FORMATOS_IMAGEN.includes(archivo.type)) return 'Solo se permiten imágenes PNG, JPG o WEBP.';
        if (archivo.size > MAX_IMAGEN) return 'La imagen no puede pesar más de 2 MB.';
        return '';
    }

    function crearSubidaImagen(form, rutaDe, alCambiar) {
        const caja = document.createElement('div');
        caja.className = 'subida-imagen hidden';
        caja.innerHTML = `
            <img class="subida-imagen-vista" alt="" hidden>
            <div class="subida-imagen-controles">
                <label>Imagen (PNG, JPG o WEBP, máx. 2 MB)<input type="file" accept="image/png,image/jpeg,image/webp"></label>
                <div class="subida-imagen-acciones">
                    <button type="button" class="btn-secundario" data-img="subir">Subir imagen</button>
                    <button type="button" class="btn-secundario" data-img="quitar">Quitar imagen</button>
                </div>
                <p class="estado-gestion" aria-live="polite"></p>
            </div>`;
        form.insertBefore(caja, form.querySelector('.form-acciones'));

        const vista = caja.querySelector('img');
        const archivo = caja.querySelector('input[type="file"]');
        const botonQuitar = caja.querySelector('[data-img="quitar"]');
        const estado = caja.querySelector('.estado-gestion');
        let fila = null;

        const mensaje = (texto, error = false) => { estado.textContent = texto; estado.classList.toggle('error-carga', error); };
        const pintar = () => {
            const url = urlImagen(fila?.imagen_url);
            vista.hidden = !url;
            if (url) vista.src = url; else vista.removeAttribute('src');
            botonQuitar.disabled = !fila?.imagen_url;
        };

        archivo.addEventListener('change', () => {
            mensaje('');
            const elegido = archivo.files && archivo.files[0];
            if (!elegido) { pintar(); return; }
            const problema = errorDeImagen(elegido);
            if (problema) { mensaje(problema, true); archivo.value = ''; pintar(); return; }
            if (typeof URL.createObjectURL === 'function') { vista.src = URL.createObjectURL(elegido); vista.hidden = false; } // vista previa
        });

        caja.querySelector('[data-img="subir"]').addEventListener('click', async () => {
            const elegido = archivo.files && archivo.files[0];
            if (!elegido) { mensaje('Selecciona primero una imagen.', true); return; }
            const problema = errorDeImagen(elegido);
            if (problema) { mensaje(problema, true); return; }
            const datos = new FormData();
            datos.append('imagen', elegido);
            try {
                const response = await apiFetch(rutaDe(fila), { method: 'PUT', body: datos });
                if (!response.ok) throw await errorDeRespuesta(response);
                fila.imagen_url = (await response.json()).imagen_url;
                archivo.value = '';
                pintar();
                mensaje('Imagen subida correctamente.');
                await alCambiar();
            } catch (error) {
                mensaje(mensajeDeError(error), true);
            }
        });

        botonQuitar.addEventListener('click', async () => {
            if (!confirm(traducirTexto('¿Quitar la imagen?'))) return;
            try {
                const response = await apiFetch(rutaDe(fila), { method: 'DELETE' });
                if (!response.ok) throw await errorDeRespuesta(response);
                fila.imagen_url = null;
                archivo.value = '';
                pintar();
                mensaje('Imagen eliminada correctamente.');
                await alCambiar();
            } catch (error) {
                mensaje(mensajeDeError(error), true);
            }
        });

        return {
            mostrar: f => { fila = f; archivo.value = ''; mensaje(''); pintar(); caja.classList.remove('hidden'); },
            ocultar: () => { fila = null; archivo.value = ''; mensaje(''); caja.classList.add('hidden'); }
        };
    }

    // ------------------------------------------------------------------
    // Gestor genérico: tabla + formulario + editar / eliminar
    // ------------------------------------------------------------------
    function crearGestor(cfg) {
        const form = $(cfg.formId);
        const tabla = $(cfg.tablaId);
        const estado = $(cfg.estadoId);
        if (!form || !tabla) return null;

        const botonGuardar = form.querySelector('button[type="submit"]');
        const textoGuardar = botonGuardar?.textContent || 'Guardar';
        let filas = [];
        let editando = null;
        // La imagen solo se puede subir a un registro que ya existe (modo edición)
        const subida = cfg.imagen ? crearSubidaImagen(form, cfg.imagen, async () => { await recargar(); await cfg.despues?.(); }) : null;

        const mensaje = (texto, error = false) => {
            if (!estado) return;
            estado.textContent = texto;
            estado.classList.toggle('error-carga', error);
        };

        const pintar = () => {
            if (!filas.length) { tabla.innerHTML = '<p>No hay registros disponibles.</p>'; return; }
            tabla.innerHTML = `<table><thead><tr>${cfg.columnas.map(c => `<th>${esc(c[0])}</th>`).join('')}<th>Acciones</th></tr></thead><tbody>${
                filas.map((fila, i) => `<tr>${cfg.columnas.map(c => `<td>${esc(c[1](fila))}</td>`).join('')}<td><div class="acciones-fila">` +
                    `<button type="button" class="btn-tabla editar" data-accion="editar" data-i="${i}">Editar</button>` +
                    `<button type="button" class="btn-tabla eliminar" data-accion="eliminar" data-i="${i}">Eliminar</button>` +
                    '</div></td></tr>').join('')
            }</tbody></table>`;
        };

        const recargar = async () => {
            tabla.innerHTML = '<p class="cargando">Cargando...</p>';
            try {
                filas = await cfg.listar();
                pintar();
            } catch (error) {
                filas = [];
                tabla.innerHTML = `<p class="error-carga">No se pudieron cargar los datos: ${esc(mensajeDeError(error))}</p>`;
            }
        };

        const modoEdicion = fila => {
            editando = fila;
            if (botonGuardar) botonGuardar.textContent = fila ? 'Actualizar' : textoGuardar;
            if (subida) { if (fila) subida.mostrar(fila); else subida.ocultar(); }
        };

        tabla.addEventListener('click', async event => {
            const boton = event.target.closest('button[data-accion]');
            if (!boton) return;
            const fila = filas[Number(boton.dataset.i)];
            if (!fila) return;

            if (boton.dataset.accion === 'editar') {
                modoEdicion(fila);
                cfg.aFormulario(fila);
                mensaje(`Editando: ${cfg.etiqueta(fila)}. Pulsa "Cancelar" para salir.`);
                form.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }

            if (!confirm(traducirTexto(`¿Eliminar ${cfg.etiqueta(fila)}? Esta acción no se puede deshacer.`))) return;
            try {
                await cfg.repo.eliminar(cfg.clave(fila));
                if (editando && cfg.clave(editando) === cfg.clave(fila)) form.reset();
                mensaje('Eliminado correctamente.');
                await recargar();
                await cfg.despues?.();
            } catch (error) {
                mensaje(mensajeDeError(error), true);
            }
        });

        form.addEventListener('submit', async event => {
            event.preventDefault();
            try {
                const cuerpo = cfg.desdeFormulario(Boolean(editando));
                if (editando) await cfg.repo.actualizar(cfg.clave(editando), cuerpo);
                else await cfg.repo.crear(cuerpo);
                const accion = editando ? 'actualizado' : 'creado';
                form.reset();
                mensaje(`Registro ${accion} correctamente.`);
                await recargar();
                await cfg.despues?.();
            } catch (error) {
                mensaje(mensajeDeError(error), true);
            }
        });

        form.addEventListener('reset', () => {
            modoEdicion(null);
            mensaje('');
            window.setTimeout(() => cfg.alLimpiar?.(), 0);
        });

        return { recargar };
    }

    const requerido = (valor, mensaje) => { if (!valor) throw new Error(mensaje); return valor; };
    const noNegativo = (valor, nombre) => {
        if (!Number.isFinite(valor) || valor < 0) throw new Error(`${nombre} no puede ser negativo.`);
        return valor;
    };

    const capacidadValida = valor => {
        if (!Number.isInteger(valor) || valor < 1) throw new Error('La capacidad máxima debe ser un número entero mayor que 0.');
        return valor;
    };

    // ------------------------------------------------------------------
    // Usuarios
    // ------------------------------------------------------------------
    const gestorUsuarios = () => crearGestor({
        formId: 'form-usuario', tablaId: 'tabla-usuarios', estadoId: 'estado-usuarios', repo: repos.usuarios,
        listar: () => repos.usuarios.listar(),
        clave: u => u.id,
        etiqueta: u => `el usuario "${u.nombre}"`,
        columnas: [['ID', u => u.id], ['Nombre', u => u.nombre], ['Rol', u => (u.rol === 'ADMIN' ? 'Administrador' : 'Usuario')]],
        aFormulario: u => {
            $('usuario-nombre').value = u.nombre;
            $('usuario-rol').value = u.rol;
            $('usuario-contrasena').value = '';
            $('usuario-contrasena').placeholder = 'Dejar vacía para no cambiarla';
        },
        alLimpiar: () => { $('usuario-contrasena').placeholder = ''; },
        desdeFormulario: editando => {
            const nombre = $('usuario-nombre').value.trim();
            const contrasena = $('usuario-contrasena').value;
            const rol = $('usuario-rol').value;
            if (!/^[\p{L}\p{N}][\p{L}\p{N} ._@-]{2,49}$/u.test(nombre)) {
                throw new Error('El nombre debe tener de 3 a 50 caracteres y solo puede contener letras, números, espacios y . _ @ -');
            }
            if ((!editando || contrasena) && (contrasena.length < 8 || contrasena.length > 100)) {
                throw new Error('La contraseña debe tener entre 8 y 100 caracteres.');
            }
            return { nombre, rol, ...(contrasena ? { contrasena } : {}) };
        }
    });

    // ------------------------------------------------------------------
    // Equipos
    // ------------------------------------------------------------------
    const gestorEquipos = () => crearGestor({
        formId: 'form-equipo-admin', tablaId: 'tabla-equipos-admin', estadoId: 'estado-equipos-admin', repo: repos.equipos,
        listar: () => repos.equipos.listar(),
        clave: e => e.nombre_equipo,
        etiqueta: e => `el equipo "${e.nombre_equipo}"`,
        imagen: e => `/equipos/${encodeURIComponent(e.nombre_equipo)}/imagen`,
        columnas: [
            ['Nombre', e => e.nombre_equipo], ['Provincia', e => e.provincia], ['Mascota', e => e.mascota],
            ['Participados', e => e.campeonatos_participados], ['Ganados', e => e.campeonatos_ganados]
        ],
        aFormulario: e => {
            $('equipo-nombre').value = e.nombre_equipo;
            $('equipo-nombre').readOnly = true; // llave primaria: no se puede cambiar
            $('equipo-provincia').value = e.provincia ?? '';
            $('equipo-mascota').value = e.mascota ?? '';
            $('equipo-participaciones').value = e.campeonatos_participados ?? 0;
            $('equipo-ganados').value = e.campeonatos_ganados ?? 0;
        },
        alLimpiar: () => { $('equipo-nombre').readOnly = false; },
        desdeFormulario: editando => {
            const cuerpo = {
                nombre_equipo: requerido($('equipo-nombre').value.trim(), 'El nombre del equipo es obligatorio.'),
                provincia: requerido($('equipo-provincia').value.trim(), 'La provincia es obligatoria.'),
                mascota: requerido($('equipo-mascota').value.trim(), 'La mascota es obligatoria.'),
                campeonatos_participados: noNegativo(numero('equipo-participaciones'), 'Los campeonatos participados'),
                campeonatos_ganados: noNegativo(numero('equipo-ganados'), 'Los campeonatos ganados')
            };
            if (cuerpo.campeonatos_ganados > cuerpo.campeonatos_participados) {
                throw new Error('Los campeonatos ganados no pueden superar los participados.');
            }
            if (editando) delete cuerpo.nombre_equipo; // el backend no acepta el nombre en el PATCH
            return cuerpo;
        },
        despues: despuesDeCambiarCatalogo
    });

    // ------------------------------------------------------------------
    // Estadios
    // ------------------------------------------------------------------
    const gestorEstadios = () => crearGestor({
        formId: 'form-estadio', tablaId: 'tabla-estadios', estadoId: 'estado-estadios', repo: repos.estadios,
        listar: () => repos.estadios.listar(),
        clave: e => e.nombre,
        etiqueta: e => `el estadio "${e.nombre}"`,
        imagen: e => `/estadios/${encodeURIComponent(e.nombre)}/imagen`,
        columnas: [
            ['Nombre', e => e.nombre],
            ['Capacidad', e => Number(e.capacidad_max).toLocaleString('es-ES')],
            ['Audiencia total', e => Number(e.audiencia_total || 0).toLocaleString('es-ES')],
            ['Partidos', e => e.total_partidos ?? '—']
        ],
        aFormulario: e => {
            $('estadio-nombre').value = e.nombre;
            $('estadio-capacidad').value = e.capacidad_max ?? 0;
            $('estadio-audiencia').value = e.audiencia_total ?? 0;
        },
        desdeFormulario: () => ({
            nombre: requerido($('estadio-nombre').value.trim(), 'El nombre del estadio es obligatorio.'),
            capacidad_max: capacidadValida(numero('estadio-capacidad')),
            audiencia_total: noNegativo(numero('estadio-audiencia'), 'La audiencia')
        }),
        despues: despuesDeCambiarCatalogo
    });

    // ------------------------------------------------------------------
    // Temporadas
    // ------------------------------------------------------------------
    const gestorTemporadas = () => crearGestor({
        formId: 'form-temporada', tablaId: 'tabla-temporadas', estadoId: 'estado-temporadas', repo: repos.temporadas,
        listar: () => repos.temporadas.listar(),
        clave: t => t.id_temporada,
        etiqueta: t => `la temporada ${t.id_temporada}`,
        columnas: [['ID', t => t.id_temporada], ['Inicio', t => fechaISO(t.fecha_inicio)], ['Fin', t => fechaISO(t.fecha_fin)]],
        aFormulario: t => {
            $('temporada-id').value = t.id_temporada;
            $('temporada-inicio').value = fechaISO(t.fecha_inicio);
            $('temporada-fin').value = fechaISO(t.fecha_fin);
        },
        desdeFormulario: () => {
            const cuerpo = {
                id_temporada: numero('temporada-id'),
                fecha_inicio: requerido($('temporada-inicio').value, 'La fecha de inicio es obligatoria.'),
                fecha_fin: requerido($('temporada-fin').value, 'La fecha de fin es obligatoria.')
            };
            if (!Number.isInteger(cuerpo.id_temporada) || cuerpo.id_temporada < 1) throw new Error('El ID de la temporada debe ser un entero positivo.');
            if (cuerpo.fecha_fin < cuerpo.fecha_inicio) throw new Error('La fecha de fin no puede ser anterior a la de inicio.');
            return cuerpo;
        },
        despues: despuesDeCambiarCatalogo
    });

    // ------------------------------------------------------------------
    // Partidos (alta / modificación / baja)
    // ------------------------------------------------------------------
    const despuesDeCambiarPartidos = async () => {
        if (typeof cargarPartidosLiga === 'function') await cargarPartidosLiga();
        await refrescarVistasPublicas();
    };

    const gestorPartidos = () => crearGestor({
        formId: 'form-nuevo-partido', tablaId: 'tabla-partidos', estadoId: 'estado-partidos', repo: repos.partidos,
        listar: () => repos.partidos.listar(),
        clave: p => p.id_partido,
        etiqueta: p => `el partido ${p.id_partido}`,
        columnas: [
            ['ID', p => p.id_partido], ['Fecha', p => fechaISO(p.fecha)], ['Temporada', p => p.id_temporada],
            ['Local', p => p.equipo_local], ['Resultado', p => `${p.goles_local} - ${p.goles_visitante}`],
            ['Visitante', p => p.equipo_visitante], ['Asist. (L - V)', p => `${p.asistencias_local ?? 0} - ${p.asistencias_visitante ?? 0}`],
            ['Estadio', p => p.nombre_estadio ?? '—']
        ],
        aFormulario: p => {
            $('partido-id').value = p.id_partido;
            $('partido-id').readOnly = true;
            $('partido-equipo-local').value = p.equipo_local;
            $('partido-equipo-visitante').value = p.equipo_visitante;
            $('partido-temporada').value = p.id_temporada;
            $('partido-fecha').value = fechaISO(p.fecha);
            $('partido-estadio').value = p.nombre_estadio ?? '';
            $('partido-goles-local').value = p.goles_local ?? 0;
            $('partido-goles-visitante').value = p.goles_visitante ?? 0;
            $('partido-asistencias-local').value = p.asistencias_local ?? 0;
            $('partido-asistencias-visitante').value = p.asistencias_visitante ?? 0;
            ['partido-equipo-local', 'partido-equipo-visitante'].forEach(id => $(id).dispatchEvent(new Event('change')));
        },
        alLimpiar: () => { $('partido-id').readOnly = false; },
        desdeFormulario: editando => {
            const id = $('partido-id').value.trim();
            const cuerpo = {
                fecha: requerido($('partido-fecha').value, 'La fecha es obligatoria.'),
                id_temporada: Number($('partido-temporada').value),
                nombre_estadio: requerido($('partido-estadio').value, 'Selecciona un estadio.'),
                equipo_local: requerido($('partido-equipo-local').value, 'Selecciona el equipo local.'),
                equipo_visitante: requerido($('partido-equipo-visitante').value, 'Selecciona el equipo visitante.'),
                goles_local: numero('partido-goles-local'),
                goles_visitante: numero('partido-goles-visitante'),
                asistencias_local: numero('partido-asistencias-local'),
                asistencias_visitante: numero('partido-asistencias-visitante')
            };
            if (!/^[A-Za-z0-9_-]{1,20}$/.test(id)) throw new Error('El ID solo puede contener letras, números, guion y guion bajo (máximo 20 caracteres).');
            if (!Number.isInteger(cuerpo.id_temporada) || cuerpo.id_temporada < 1) throw new Error('Selecciona una temporada.');
            if (cuerpo.equipo_local === cuerpo.equipo_visitante) throw new Error('El equipo local y el visitante deben ser diferentes.');
            ['goles_local', 'goles_visitante', 'asistencias_local', 'asistencias_visitante'].forEach(campo => {
                if (!Number.isInteger(cuerpo[campo]) || cuerpo[campo] < 0) throw new Error('Los goles y las asistencias deben ser números enteros no negativos.');
            });
            if (cuerpo.asistencias_local > cuerpo.goles_local) throw new Error('Las asistencias del local no pueden superar a sus goles.');
            if (cuerpo.asistencias_visitante > cuerpo.goles_visitante) throw new Error('Las asistencias del visitante no pueden superar a sus goles.');
            const opcion = $('partido-temporada').selectedOptions[0];
            const inicio = opcion?.dataset.inicio;
            const fin = opcion?.dataset.fin;
            if (inicio && fin && (cuerpo.fecha < inicio || cuerpo.fecha > fin)) {
                throw new Error(`La fecha del partido debe estar dentro de la temporada (${inicio} a ${fin}).`);
            }
            return editando ? cuerpo : { id_partido: id, ...cuerpo };
        },
        despues: despuesDeCambiarPartidos
    });

    // ------------------------------------------------------------------
    // Jugadores (con estadísticas propias según la posición)
    // ------------------------------------------------------------------
    const EXTRAS_POSICION = {
        DELANTERO: [['tiros_puerta', 'Tiros a puerta']],
        CENTROCAMPISTA: [['pases_completos', 'Pases completos'], ['intercepciones', 'Intercepciones']],
        DEFENSA: [['entradas', 'Entradas'], ['bloqueos', 'Bloqueos']],
        PORTERO: [['atajadas', 'Atajadas'], ['goles_encajados', 'Goles encajados']]
    };

    function pintarExtras(posicion, fila = {}) {
        const contenedor = $('jugador-extra');
        if (!contenedor) return;
        contenedor.innerHTML = (EXTRAS_POSICION[posicion] || []).map(([campo, titulo]) =>
            `<label>${esc(titulo)}<input type="number" min="0" value="${Number(fila[campo]) || 0}" data-extra="${campo}"></label>`).join('');
    }

    // La lista de futbolistas no incluye las estadísticas propias de la posición (tiros a puerta, atajadas...).
    // Se piden al detalle del jugador y, hasta que lleguen, se bloquea "Actualizar" para no guardarlas a 0.
    async function cargarExtrasJugador(j) {
        if (demoActivo()) { pintarExtras(j.posicion, j); return; }
        const boton = $('form-jugador')?.querySelector('button[type="submit"]');
        const estado = $('estado-jugadores-admin');
        if (boton) boton.disabled = true;
        try {
            const detalle = await admApi(`/futbolistas/${encodeURIComponent(j.id_futbolista)}`);
            if ($('jugador-id').value !== j.id_futbolista) return; // se canceló o se eligió otro jugador
            pintarExtras($('jugador-posicion').value === j.posicion ? j.posicion : $('jugador-posicion').value, detalle.estadisticas_posicion || {});
            if (boton) boton.disabled = false;
        } catch (error) {
            if (estado) {
                estado.textContent = `No se pudieron cargar las estadísticas de su posición (no se puede guardar para no perderlas): ${mensajeDeError(error)}`;
                estado.classList.add('error-carga');
            }
        }
    }

    const gestorJugadores = () => crearGestor({
        formId: 'form-jugador', tablaId: 'tabla-jugadores-admin', estadoId: 'estado-jugadores-admin', repo: repos.jugadores,
        listar: () => repos.jugadores.listar(),
        clave: j => j.id_futbolista,
        etiqueta: j => `al jugador "${j.nombre}"`,
        imagen: j => `/futbolistas/${encodeURIComponent(j.id_futbolista)}/imagen`,
        columnas: [
            ['ID', j => j.id_futbolista], ['Nombre', j => j.nombre], ['Equipo', j => j.id_equipo], ['Posición', j => j.posicion],
            ['Nº', j => j.numero ?? '—'], ['Edad', j => j.edad ?? '—'], ['Goles', j => j.goles ?? 0], ['Asist.', j => j.asistencias ?? 0]
        ],
        aFormulario: j => {
            $('jugador-id').value = j.id_futbolista;
            $('jugador-id').readOnly = true;
            $('jugador-nombre').value = j.nombre;
            $('jugador-numero').value = j.numero ?? 1;
            $('jugador-edad').value = j.edad ?? 20;
            $('jugador-equipo').value = j.id_equipo;
            $('jugador-posicion').value = j.posicion;
            $('jugador-partidos').value = j.partidos_jugados ?? 0;
            $('jugador-goles').value = j.goles ?? 0;
            $('jugador-asistencias').value = j.asistencias ?? 0;
            pintarExtras(j.posicion, {});
            cargarExtrasJugador(j);
        },
        alLimpiar: () => {
            $('jugador-id').readOnly = false;
            pintarExtras($('jugador-posicion').value);
            const boton = $('form-jugador')?.querySelector('button[type="submit"]');
            if (boton) boton.disabled = false;
        },
        desdeFormulario: editando => {
            const id = requerido($('jugador-id').value.trim(), 'El ID es obligatorio.');
            const numeroCamiseta = numero('jugador-numero');
            const edad = numero('jugador-edad');
            if (!Number.isInteger(numeroCamiseta) || numeroCamiseta < 1 || numeroCamiseta > 99) throw new Error('El número de camiseta debe estar entre 1 y 99.');
            if (!Number.isInteger(edad) || edad < 1 || edad > 100) throw new Error('La edad debe estar entre 1 y 100.');
            if (!$('jugador-equipo').value) throw new Error('Selecciona un equipo.');

            const extras = {};
            $('jugador-extra').querySelectorAll('[data-extra]').forEach(input => {
                extras[input.dataset.extra] = noNegativo(Number(input.value), 'Las estadísticas');
            });

            const cuerpo = {
                nombre: requerido($('jugador-nombre').value.trim(), 'El nombre es obligatorio.'),
                numero: numeroCamiseta,
                edad,
                id_equipo: $('jugador-equipo').value,
                posicion: $('jugador-posicion').value,
                partidos_jugados: noNegativo(numero('jugador-partidos'), 'Los partidos jugados'),
                goles: noNegativo(numero('jugador-goles'), 'Los goles'),
                asistencias: noNegativo(numero('jugador-asistencias'), 'Las asistencias'),
                ...extras
            };
            return editando ? cuerpo : { id_futbolista: id, ...cuerpo };
        },
        despues: refrescarVistasPublicas
    });

    // ------------------------------------------------------------------
    // Entrenadores
    // ------------------------------------------------------------------
    const gestorEntrenadores = () => crearGestor({
        formId: 'form-entrenador', tablaId: 'tabla-entrenadores', estadoId: 'estado-entrenadores', repo: repos.entrenadores,
        listar: () => repos.entrenadores.listar(),
        clave: e => e.id_futbolista,
        etiqueta: e => `al entrenador "${e.nombre}"`,
        imagen: e => `/futbolistas/${encodeURIComponent(e.id_futbolista)}/imagen`,
        columnas: [
            ['ID', e => e.id_futbolista], ['Nombre', e => e.nombre], ['Equipo', e => e.id_equipo],
            ['Edad', e => e.edad ?? '—'], ['Experiencia (años)', e => e.anios_exp ?? 0]
        ],
        aFormulario: e => {
            $('entrenador-id').value = e.id_futbolista;
            $('entrenador-id').readOnly = true;
            $('entrenador-nombre').value = e.nombre;
            $('entrenador-edad').value = e.edad ?? 40;
            $('entrenador-equipo').value = e.id_equipo;
            $('entrenador-experiencia').value = e.anios_exp ?? 0;
        },
        alLimpiar: () => { $('entrenador-id').readOnly = false; },
        desdeFormulario: editando => {
            const id = requerido($('entrenador-id').value.trim(), 'El ID es obligatorio.');
            const edad = numero('entrenador-edad');
            const experiencia = numero('entrenador-experiencia');
            if (!Number.isInteger(edad) || edad < 1 || edad > 100) throw new Error('La edad debe estar entre 1 y 100.');
            if (!Number.isInteger(experiencia) || experiencia < 0 || experiencia > 80) throw new Error('Los años de experiencia deben estar entre 0 y 80.');
            if (!$('entrenador-equipo').value) throw new Error('Selecciona un equipo.');
            const cuerpo = {
                nombre: requerido($('entrenador-nombre').value.trim(), 'El nombre es obligatorio.'),
                edad,
                id_equipo: $('entrenador-equipo').value,
                anios_exp: experiencia
            };
            return editando ? cuerpo : { id_futbolista: id, ...cuerpo };
        },
        despues: refrescarVistasPublicas
    });

    // ------------------------------------------------------------------
    // Estadísticas por partido (relación futbolistas <-> partidos)
    // ------------------------------------------------------------------
    const estadisticas = (() => {
        const base = id => `/partidos/${encodeURIComponent(id)}/estadisticas`;
        const api = {
            partidos: () => (demoActivo() ? Promise.resolve(DATOS_OFFLINE.partidos.map(p => ({ ...p }))) : admApi('/partidos')),
            jugadores: () => (demoActivo()
                ? Promise.resolve(DATOS_OFFLINE.futbolistas.filter(f => f.tipo === 'JUGADOR').map(f => ({ ...f })))
                : admApi('/futbolistas?tipo=JUGADOR')),
            listar: async idPartido => (demoActivo()
                ? DATOS_OFFLINE.estadisticas.filter(e => e.id_partido === idPartido).map(e => ({ ...e }))
                : admApi(base(idPartido))),
            crear: async (idPartido, cuerpo) => {
                if (!demoActivo()) return admApi(base(idPartido), 'POST', cuerpo);
                if (DATOS_OFFLINE.estadisticas.some(e => e.id_partido === idPartido && e.id_futbolista === cuerpo.id_futbolista)) {
                    throw new Error('Conflicto: ese futbolista ya tiene estadísticas en este partido. Edítalas desde la tabla.');
                }
                DATOS_OFFLINE.estadisticas.push({ id_partido: idPartido, ...cuerpo });
                return true;
            },
            actualizar: async (idPartido, idFutbolista, cuerpo) => {
                if (!demoActivo()) return admApi(`${base(idPartido)}/${encodeURIComponent(idFutbolista)}`, 'PATCH', cuerpo);
                Object.assign(DATOS_OFFLINE.estadisticas.find(e => e.id_partido === idPartido && e.id_futbolista === idFutbolista) || {}, cuerpo);
                return true;
            },
            eliminar: async (idPartido, idFutbolista) => {
                if (!demoActivo()) return admApi(`${base(idPartido)}/${encodeURIComponent(idFutbolista)}`, 'DELETE');
                DATOS_OFFLINE.estadisticas = DATOS_OFFLINE.estadisticas.filter(e => !(e.id_partido === idPartido && e.id_futbolista === idFutbolista));
                return true;
            }
        };

        let partidos = [];
        let jugadores = [];
        let filas = [];
        let editando = null;

        const selPartido = () => $('estadistica-partido');
        const selFut = () => $('estadistica-futbolista');
        const estado = () => $('estado-estadisticas');
        const mensaje = (texto, error = false) => {
            const el = estado();
            if (!el) return;
            el.textContent = texto;
            el.classList.toggle('error-carga', error);
        };
        const partidoActual = () => partidos.find(p => p.id_partido === selPartido().value);
        const nombreDe = id => jugadores.find(j => j.id_futbolista === id);

        function pintarTabla() {
            const tabla = $('tabla-estadisticas');
            if (!selPartido().value) { tabla.innerHTML = '<p>Selecciona un partido para ver sus estadísticas.</p>'; return; }
            if (!filas.length) { tabla.innerHTML = '<p>Este partido todavía no tiene estadísticas registradas.</p>'; return; }
            tabla.innerHTML = `<table><thead><tr><th>Futbolista</th><th>Equipo</th><th>Goles</th><th>Asistencias</th><th>Acciones</th></tr></thead><tbody>${
                filas.map((f, i) => {
                    const jugador = nombreDe(f.id_futbolista);
                    return `<tr><td>${esc(f.nombre ?? jugador?.nombre ?? f.id_futbolista)}</td><td>${esc(jugador?.id_equipo ?? '—')}</td><td>${esc(f.goles)}</td><td>${esc(f.asistencias)}</td>` +
                        `<td><div class="acciones-fila"><button type="button" class="btn-tabla editar" data-accion="editar" data-i="${i}">Editar</button>` +
                        `<button type="button" class="btn-tabla eliminar" data-accion="eliminar" data-i="${i}">Eliminar</button></div></td></tr>`;
                }).join('')
            }</tbody></table>`;
        }

        function pintarFutbolistas() {
            const p = partidoActual();
            const candidatos = p ? jugadores.filter(j => j.id_equipo === p.equipo_local || j.id_equipo === p.equipo_visitante) : [];
            selFut().innerHTML = '<option value="">Selecciona un futbolista</option>' +
                candidatos.map(j => `<option value="${esc(j.id_futbolista)}">${esc(j.nombre)} (${esc(j.id_equipo)})</option>`).join('');
        }

        async function cargarTabla() {
            const id = selPartido().value;
            filas = [];
            if (!id) { pintarTabla(); return; }
            $('tabla-estadisticas').innerHTML = '<p class="cargando">Cargando...</p>';
            try {
                filas = await api.listar(id);
                pintarTabla();
            } catch (error) {
                $('tabla-estadisticas').innerHTML = `<p class="error-carga">No se pudieron cargar las estadísticas: ${esc(mensajeDeError(error))}</p>`;
            }
        }

        async function iniciar() {
            const previo = selPartido().value;
            try {
                [partidos, jugadores] = await Promise.all([api.partidos(), api.jugadores()]);
                selPartido().innerHTML = '<option value="">Selecciona un partido</option>' + partidos.map(p =>
                    `<option value="${esc(p.id_partido)}">${esc(p.id_partido)} · ${esc(p.equipo_local)} vs ${esc(p.equipo_visitante)}</option>`).join('');
                if (previo && partidos.some(p => p.id_partido === previo)) selPartido().value = previo;
                pintarFutbolistas();
                await cargarTabla();
            } catch (error) {
                partidos = []; jugadores = [];
                selPartido().innerHTML = '<option value="">No disponible</option>';
                selFut().innerHTML = '<option value="">No disponible</option>';
                $('tabla-estadisticas').innerHTML = `<p class="error-carga">No se pudieron cargar los datos: ${esc(mensajeDeError(error))}</p>`;
            }
        }

        // Reglas del backend, comprobadas también en el cliente
        function validar(p, idFutbolista, goles, asistencias) {
            if (!Number.isInteger(goles) || goles < 0) throw new Error('Los goles no pueden ser negativos.');
            if (!Number.isInteger(asistencias) || asistencias < 0) throw new Error('Las asistencias no pueden ser negativas.');
            const jugador = nombreDe(idFutbolista);
            if (!jugador || (jugador.id_equipo !== p.equipo_local && jugador.id_equipo !== p.equipo_visitante)) {
                throw new Error('El futbolista debe pertenecer a uno de los dos equipos del partido.');
            }
            const esLocal = jugador.id_equipo === p.equipo_local;
            const golesEquipo = Number(esLocal ? p.goles_local : p.goles_visitante);
            const asistenciasEquipo = Number((esLocal ? p.asistencias_local : p.asistencias_visitante) ?? 0);
            const delEquipo = filas.filter(f => f.id_futbolista !== idFutbolista && nombreDe(f.id_futbolista)?.id_equipo === jugador.id_equipo);
            const golesYa = delEquipo.reduce((suma, f) => suma + Number(f.goles || 0), 0);
            const asistenciasYa = delEquipo.reduce((suma, f) => suma + Number(f.asistencias || 0), 0);
            if (golesYa + goles > golesEquipo) {
                throw new Error(`${jugador.id_equipo} solo marcó ${golesEquipo} gol(es) en este partido; con estos datos los jugadores sumarían ${golesYa + goles}.`);
            }
            if (asistenciasYa + asistencias > asistenciasEquipo) {
                throw new Error(`${jugador.id_equipo} solo registra ${asistenciasEquipo} asistencia(s) en este partido; con estos datos los jugadores sumarían ${asistenciasYa + asistencias}. Súbelas antes en la pestaña Partidos.`);
            }
        }

        function salirEdicion() {
            editando = null;
            selFut().disabled = false;
            selPartido().disabled = false;
            const boton = $('form-estadistica').querySelector('button[type="submit"]');
            if (boton) boton.textContent = 'Guardar estadística';
        }

        function enlazar() {
            selPartido()?.addEventListener('change', async () => { salirEdicion(); pintarFutbolistas(); await cargarTabla(); });

            $('form-estadistica')?.addEventListener('submit', async event => {
                event.preventDefault();
                const p = partidoActual();
                const idFutbolista = selFut().value;
                const goles = numero('estadistica-goles');
                const asistencias = numero('estadistica-asistencias');
                try {
                    if (!p) throw new Error('Selecciona un partido.');
                    if (!idFutbolista) throw new Error('Selecciona un futbolista.');
                    validar(p, idFutbolista, goles, asistencias);
                    if (editando) await api.actualizar(p.id_partido, idFutbolista, { goles, asistencias });
                    else await api.crear(p.id_partido, { id_futbolista: idFutbolista, goles, asistencias });
                    const accion = editando ? 'actualizada' : 'registrada';
                    const idPartido = p.id_partido;
                    $('form-estadistica').reset();
                    selPartido().value = idPartido;
                    pintarFutbolistas();
                    mensaje(`Estadística ${accion} correctamente.`);
                    await cargarTabla();
                    await refrescarVistasPublicas();
                } catch (error) {
                    mensaje(mensajeDeError(error), true);
                }
            });

            $('form-estadistica')?.addEventListener('reset', () => { salirEdicion(); mensaje(''); });

            $('tabla-estadisticas')?.addEventListener('click', async event => {
                const boton = event.target.closest('button[data-accion]');
                if (!boton) return;
                const fila = filas[Number(boton.dataset.i)];
                const p = partidoActual();
                if (!fila || !p) return;

                if (boton.dataset.accion === 'editar') {
                    editando = fila;
                    selFut().value = fila.id_futbolista;
                    selFut().disabled = true;
                    $('estadistica-goles').value = fila.goles;
                    $('estadistica-asistencias').value = fila.asistencias;
                    $('form-estadistica').querySelector('button[type="submit"]').textContent = 'Actualizar estadística';
                    mensaje('Editando estadística. Pulsa "Cancelar" para salir.');
                    return;
                }

                if (!confirm(traducirTexto('¿Eliminar esta estadística?'))) return;
                try {
                    await api.eliminar(p.id_partido, fila.id_futbolista);
                    mensaje('Estadística eliminada correctamente.');
                    await cargarTabla();
                    await refrescarVistasPublicas();
                } catch (error) {
                    mensaje(mensajeDeError(error), true);
                }
            });
        }

        return { iniciar, enlazar };
    })();

    // ------------------------------------------------------------------
    // Cambio de contraseña propia
    // ------------------------------------------------------------------
    function enlazarPassword() {
        $('form-password')?.addEventListener('submit', async event => {
            event.preventDefault();
            const estado = $('estado-password');
            const mostrar = (texto, error = false) => { estado.textContent = texto; estado.classList.toggle('error-carga', error); };
            const actual = $('password-actual').value;
            const nueva = $('password-nueva').value;

            if (nueva.length < 8 || nueva.length > 100) { mostrar('La contraseña nueva debe tener entre 8 y 100 caracteres.', true); return; }
            if (nueva === actual) { mostrar('La contraseña nueva debe ser distinta de la actual.', true); return; }

            if (demoActivo()) {
                $('form-password').reset();
                mostrar('Modo demostración: no se cambia ninguna contraseña real.');
                return;
            }

            try {
                const data = await admApi('/auth/password', 'PATCH', { contrasena_actual: actual, contrasena_nueva: nueva });
                if (data?.token) {
                    const sesion = sesionActual();
                    sesion.token = data.token;
                    guardarSesion(sesion, Boolean(localStorage.getItem('ligaSession')));
                }
                $('form-password').reset();
                mostrar('Contraseña cambiada correctamente. Tus otras sesiones han dejado de ser válidas.');
            } catch (error) {
                mostrar(mensajeDeError(error), true);
            }
        });
    }

    // ------------------------------------------------------------------
    // Arranque: pestañas internas y carga perezosa de cada panel
    // ------------------------------------------------------------------
    document.addEventListener('DOMContentLoaded', () => {
        const gestores = {
            'gestion-usuarios': gestorUsuarios(),
            'gestion-equipos': gestorEquipos(),
            'gestion-estadios': gestorEstadios(),
            'gestion-temporadas': gestorTemporadas(),
            'gestion-partidos': gestorPartidos(),
            'gestion-jugadores': gestorJugadores(),
            'gestion-entrenadores': gestorEntrenadores()
        };

        pintarExtras($('jugador-posicion')?.value || 'DELANTERO');
        $('jugador-posicion')?.addEventListener('change', event => pintarExtras(event.target.value));

        estadisticas.enlazar();
        enlazarPassword();

        const cargarPanel = async idPanel => {
            if (idPanel === 'gestion-estadisticas') { await estadisticas.iniciar(); return; }
            if (idPanel === 'gestion-partidos') await cargarOpcionesPartido(); // selects de equipos, temporadas y estadios
            if (idPanel === 'gestion-jugadores' || idPanel === 'gestion-entrenadores') await refrescarSelectsEquipos();
            await gestores[idPanel]?.recargar();
        };

        const panelActivo = () => document.querySelector('.admin-subtab.active')?.dataset.adminPanel || 'gestion-usuarios';

        document.querySelectorAll('.admin-subtab').forEach(boton => {
            boton.addEventListener('click', () => {
                document.querySelectorAll('.admin-subtab').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.panel-gestion').forEach(p => p.classList.add('hidden'));
                boton.classList.add('active');
                $(boton.dataset.adminPanel)?.classList.remove('hidden');
                if (esAdmin()) cargarPanel(boton.dataset.adminPanel);
            });
        });

        // Al abrir la sección (menú o dirección #/administracion) se cargan los datos del panel activo
        window.addEventListener('liga:seccion', evento => {
            if (evento.detail === 'administracion' && esAdmin()) cargarPanel(panelActivo());
        });
    });
})();
