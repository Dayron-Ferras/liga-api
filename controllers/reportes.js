import { ReporteModel } from '../models/reporte.js'
import { PartidoModel } from '../models/partido.js'
import { validateReporte, validateEnvio } from '../schemas/reportes.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'
import { generarPdf } from '../utils/pdf.js'
import { traductor } from '../utils/i18nReportes.js'
import { enviarCorreo } from '../utils/mailer.js'

const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')

async function resolverTemporada (idPedido) {
  if (idPedido !== undefined) {
    const t = await ReporteModel.temporadaExiste(idPedido)
    if (!t) throw new HttpError(404, 'SEASON_NOT_FOUND', 'Temporada no encontrada')
    return t
  }
  return ReporteModel.temporadaReciente()
}

// Cada reporte devuelve { datos, pdf: { titulo, subtitulo, bloques }, archivo }. "datos" es lo que recibe el frontend en JSON.
const REPORTES = {
  async posiciones (p, t) {
    const temporada = await resolverTemporada(p.temporada)
    if (!temporada) throw new HttpError(404, 'SEASON_NOT_FOUND', 'No hay temporadas registradas')
    const filas = await ReporteModel.posiciones(temporada.id_temporada)
    return {
      datos: { temporada, tabla: filas },
      archivo: `Tabla_Posiciones_${temporada.id_temporada}`,
      pdf: {
        titulo: t('posiciones'),
        subtitulo: `${t('temporada')} ${temporada.id_temporada} (${temporada.fecha_inicio} → ${temporada.fecha_fin})`,
        bloques: [
          {
            tipo: 'tabla',
            columnas: [
              { clave: 'posicion', titulo: t('pos'), ancho: 0.7, alinear: 'center' },
              { clave: 'equipo', titulo: t('equipo'), ancho: 3 },
              ...[['partidos_jugados', 'pj'], ['ganados', 'g'], ['empatados', 'e'], ['perdidos', 'p'], ['goles_favor', 'gf'], ['goles_contra', 'gc'], ['diferencia_goles', 'dg'], ['puntos', 'pts']]
                .map(([clave, k]) => ({ clave, titulo: t(k), ancho: 0.8, alinear: 'center' }))
            ],
            filas: filas
          },
          { tipo: 'nota', texto: t('leyendaPosiciones') }
        ]
      }
    }
  },

  async 'all-stars' (p, t) {
    const filas = (await ReporteModel.allStars()).map((f) => ({ ...f, posicion_txt: t(f.posicion) }))
    return {
      datos: { jugadores: filas.map(({ posicion_txt, ...r }) => r) },
      archivo: 'All_Stars',
      pdf: {
        titulo: t('allStars'),
        bloques: [
          {
            tipo: 'tabla',
            columnas: [
              { clave: 'posicion_txt', titulo: t('posicion'), ancho: 2 },
              { clave: 'nombre', titulo: t('jugador'), ancho: 3 },
              { clave: 'id_equipo', titulo: t('equipo'), ancho: 2.5 },
              { clave: 'numero', titulo: t('numero'), ancho: 0.8, alinear: 'center' },
              { clave: 'puntuacion', titulo: t('puntuacion'), ancho: 1.2, alinear: 'center' }
            ],
            filas
          },
          { tipo: 'nota', texto: t('criterioAllStars') }
        ]
      }
    }
  },

  async 'estado-equipo' (p, t) {
    const temporada = p.temporada !== undefined ? await resolverTemporada(p.temporada) : null
    const e = await ReporteModel.estadoEquipo(p.equipo, temporada?.id_temporada)
    if (!e) throw new HttpError(404, 'TEAM_NOT_FOUND', 'Equipo no encontrado')
    const { equipo, entrenador, plantilla, balance, partidos, goleador } = e
    const b = balance
    return {
      datos: { equipo, temporada: temporada?.id_temporada ?? null, entrenador, balance, goleador, plantilla, partidos },
      archivo: `Estado_${slug(equipo.nombre_equipo)}`,
      pdf: {
        titulo: `${t('estadoEquipo')}: ${equipo.nombre_equipo}`,
        subtitulo: `${t('temporada')}: ${temporada ? temporada.id_temporada : t('todas')}`,
        bloques: [
          { tipo: 'seccion', titulo: t('datosGenerales') },
          {
            tipo: 'pares',
            filas: [
              [t('provincia'), equipo.provincia],
              [t('mascota'), equipo.mascota],
              [t('campeonatos'), `${equipo.campeonatos_ganados} / ${equipo.campeonatos_participados}`],
              [t('entrenador'), entrenador ? `${entrenador.nombre} (${entrenador.anios_exp} ${t('aniosExp')})` : t('sinEntrenador')],
              [t('maxGoleador'), goleador ? `${goleador.nombre} (${goleador.goles} ${t('goles').toLowerCase()})` : '—']
            ]
          },
          { tipo: 'seccion', titulo: t('balance') },
          {
            tipo: 'tabla',
            columnas: ['pj', 'g', 'e', 'p', 'gf', 'gc', 'dg', 'pts'].map((k) => ({ clave: k, titulo: t(k), alinear: 'center' })),
            filas: [{ pj: b.jugados, g: b.ganados, e: b.empatados, p: b.perdidos, gf: b.goles_favor, gc: b.goles_contra, dg: b.diferencia_goles, pts: b.puntos }]
          },
          { tipo: 'seccion', titulo: t('plantilla') },
          {
            tipo: 'tabla',
            columnas: [
              { clave: 'numero', titulo: t('numero'), ancho: 0.7, alinear: 'center' },
              { clave: 'nombre', titulo: t('jugador'), ancho: 3 },
              { clave: 'posicion_txt', titulo: t('posicion'), ancho: 2 },
              { clave: 'goles', titulo: t('goles'), ancho: 1, alinear: 'center' },
              { clave: 'asistencias', titulo: t('asistencias'), ancho: 1, alinear: 'center' }
            ],
            filas: plantilla.map((j) => ({ ...j, posicion_txt: t(j.posicion) }))
          },
          { tipo: 'seccion', titulo: t('partidos') },
          { tipo: 'tabla', columnas: columnasPartidos(t), filas: partidos.map(filaPartido) }
        ]
      }
    }
  },

  async partidos (p, t) {
    const filas = await PartidoModel.getAll(p.filtros)
    const textoFiltros = Object.entries(p.filtros).map(([k, v]) => `${k}: ${v}`).join(', ') || t('sinFiltros')
    return {
      datos: { filtros: p.filtros, total: filas.length, partidos: filas },
      archivo: 'Partidos',
      pdf: {
        titulo: t('partidosReporte'),
        subtitulo: `${t('filtros')}: ${textoFiltros} — ${t('total')}: ${filas.length}`,
        bloques: [{ tipo: 'tabla', columnas: columnasPartidos(t), filas: filas.map(filaPartido) }]
      }
    }
  }
}

const columnasPartidos = (t) => [
  { clave: 'fecha', titulo: t('fecha'), ancho: 1.6 },
  { clave: 'equipo_local', titulo: t('local'), ancho: 2.4 },
  { clave: 'marcador', titulo: t('resultado'), ancho: 1.5, alinear: 'center' },
  { clave: 'equipo_visitante', titulo: t('visitante'), ancho: 2.4 },
  { clave: 'nombre_estadio', titulo: t('estadio'), ancho: 2.2 }
]
const filaPartido = (p) => ({ ...p, marcador: `${p.goles_local} - ${p.goles_visitante}` })

// Construye un reporte (datos y/o PDF) a partir de los parámetros ya validados
async function construir (tipo, parametros) {
  const t = traductor(parametros.lang)
  const r = await REPORTES[tipo](parametros, t)
  return { ...r, t }
}

export class ReporteController {
  static async generar (req, res) {
    const tipo = req.params.tipo
    if (!REPORTES[tipo]) throw new HttpError(404, 'REPORT_NOT_FOUND', 'Reporte no encontrado')
    const parametros = validated(validateReporte(tipo, req.query))
    const r = await construir(tipo, parametros)
    if (parametros.formato === 'pdf') {
      const pdf = await generarPdf({ ...r.pdf, t: r.t })
      res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${r.archivo}.pdf"`, 'Cache-Control': 'no-store' })
      return res.send(pdf)
    }
    res.json(r.datos)
  }

  static async enviar (req, res) {
    const body = validated(validateEnvio(req.body))
    // los parámetros del reporte se validan igual que en GET (el PDF se genera siempre)
    const parametros = validated(validateReporte(body.reporte, { ...body.parametros, formato: 'pdf', lang: body.lang }))
    const r = await construir(body.reporte, parametros)
    const pdf = await generarPdf({ ...r.pdf, t: r.t })
    const info = await enviarCorreo({
      para: body.destinatario,
      asunto: body.asunto ?? `${r.t('asuntoCorreo')}: ${r.pdf.titulo}`,
      texto: `${body.mensaje ? `${body.mensaje}\n\n` : ''}${r.t('cuerpoCorreo')}\n\n— ${req.user.nombre}`,
      adjunto: { nombre: `${r.archivo}.pdf`, contenido: pdf }
    })
    res.json({ enviado: true, destinatario: body.destinatario, archivo: `${r.archivo}.pdf`, id: info.id })
  }
}
