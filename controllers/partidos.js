import { PartidoModel } from '../models/partido.js'
import { EstadisticaModel } from '../models/estadistica.js'
import { validatePartido, validatePartialPartido, validateIdPartido, validateFiltros } from '../schemas/partidos.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'

const noEncontrado = () => new HttpError(404, 'MATCH_NOT_FOUND', 'Partido no encontrado')
const idDe = (req) => validated(validateIdPartido(req.params.id))

const CAMPOS = ['id_partido', 'fecha', 'id_temporada', 'nombre_estadio', 'equipo_local', 'equipo_visitante',
  'goles_local', 'goles_visitante', 'asistencias_local', 'asistencias_visitante']
const soloCampos = (p) => Object.fromEntries(CAMPOS.map((c) => [c, p[c]]))

// Verifica que equipos, estadio y temporada existan, con un mensaje claro por campo
async function exigirReferencias (p) {
  const existe = await PartidoModel.existenReferencias(p)
  const textos = {
    equipo_local: `El equipo local "${p.equipo_local}" no existe.`,
    equipo_visitante: `El equipo visitante "${p.equipo_visitante}" no existe.`,
    nombre_estadio: `El estadio "${p.nombre_estadio}" no existe.`,
    id_temporada: `La temporada ${p.id_temporada} no existe.`
  }
  const errores = Object.keys(textos).filter((c) => !existe[c]).map((c) => ({ campo: c, mensaje: textos[c] }))
  if (errores.length > 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', errores)
}

export class PartidoController {
  static async getAll (req, res) {
    const filtros = validated(validateFiltros(req.query))
    res.json(await PartidoModel.getAll(filtros))
  }

  static async getById (req, res) {
    const id = idDe(req)
    const partido = await PartidoModel.getById(id)
    if (!partido) throw noEncontrado()
    res.json({ ...partido, jugadores: await PartidoModel.getJugadores(id) })
  }

  static async create (req, res) {
    const data = validated(validatePartido(req.body))
    if (await PartidoModel.getById(data.id_partido)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe un partido con ese id')
    }
    await exigirReferencias(data)
    res.status(201).json(await PartidoModel.create(data))
  }

  static async update (req, res) {
    const id = idDe(req)
    const cambios = validated(validatePartialPartido(req.body))
    const actual = await PartidoModel.getById(id)
    if (!actual) throw noEncontrado()

    // Se combinan los cambios con lo guardado y se valida el partido completo
    const completo = validated(validatePartido({ ...soloCampos(actual), ...cambios }))
    await exigirReferencias(completo)

    if (cambios.equipo_local !== undefined || cambios.equipo_visitante !== undefined) {
      const ajenos = await PartidoModel.contarJugadoresAjenos(id, completo.equipo_local, completo.equipo_visitante)
      if (ajenos > 0) {
        throw new HttpError(409, 'IN_USE', 'Hay jugadores con estadísticas en este partido que pertenecen a un equipo que dejaría de jugarlo. Elimina primero esas estadísticas.')
      }
    }

    // Los goles y asistencias del partido no pueden quedar por debajo de lo que ya suman sus jugadores
    const sumas = await EstadisticaModel.sumasPorEquipo(id)
    const errores = []
    for (const s of sumas) {
      const lado = s.id_equipo === completo.equipo_local ? 'local' : 'visitante'
      if (s.goles > completo[`goles_${lado}`]) {
        errores.push({ campo: `goles_${lado}`, mensaje: `Los jugadores de ${s.id_equipo} ya suman ${s.goles} goles en este partido; no puede tener menos.` })
      }
      if (s.asistencias > completo[`asistencias_${lado}`]) {
        errores.push({ campo: `asistencias_${lado}`, mensaje: `Los jugadores de ${s.id_equipo} ya suman ${s.asistencias} asistencias en este partido; no puede tener menos.` })
      }
    }
    if (errores.length > 0) throw new HttpError(409, 'IN_USE', 'El partido tiene estadísticas de jugadores que no cuadrarían con esos valores', errores)

    res.json(await PartidoModel.update(id, completo))
  }

  static async delete (req, res) {
    const id = idDe(req)
    if (!await PartidoModel.getById(id)) throw noEncontrado()
    // elimina_partido borra también las estadísticas por jugador de ese partido
    await PartidoModel.delete(id)
    res.status(204).send()
  }
}
