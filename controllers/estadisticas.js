import { EstadisticaModel } from '../models/estadistica.js'
import { PartidoModel } from '../models/partido.js'
import { FutbolistaModel } from '../models/futbolista.js'
import { validateEstadistica, validatePartialEstadistica } from '../schemas/estadisticas.js'
import { validateIdPartido } from '../schemas/partidos.js'
import { validateIdFutbolista } from '../schemas/futbolistas.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'

const partidoNoEncontrado = () => new HttpError(404, 'MATCH_NOT_FOUND', 'Partido no encontrado')
const statNoEncontrada = () => new HttpError(404, 'STAT_NOT_FOUND', 'Ese jugador no tiene estadísticas en este partido')

async function partidoDe (req) {
  const id = validated(validateIdPartido(req.params.idPartido))
  const partido = await PartidoModel.getById(id)
  if (!partido) throw partidoNoEncontrado()
  return partido
}

export class EstadisticaController {
  static async getAll (req, res) {
    const partido = await partidoDe(req)
    res.json(await EstadisticaModel.getByPartido(partido.id_partido))
  }

  static async getOne (req, res) {
    const partido = await partidoDe(req)
    const idF = validated(validateIdFutbolista(req.params.idFutbolista))
    const stat = await EstadisticaModel.get(partido.id_partido, idF)
    if (!stat) throw statNoEncontrada()
    res.json(stat)
  }

  static async create (req, res) {
    const partido = await partidoDe(req)
    const data = validated(validateEstadistica(req.body))

    const jugador = await FutbolistaModel.getById(data.id_futbolista)
    if (!jugador) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'id_futbolista', mensaje: 'El jugador indicado no existe.' }])
    }
    if (jugador.tipo !== 'JUGADOR') {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'id_futbolista', mensaje: `${jugador.nombre} es entrenador: solo los jugadores tienen estadísticas.` }])
    }
    if (![partido.equipo_local, partido.equipo_visitante].includes(jugador.id_equipo)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'id_futbolista', mensaje: `${jugador.nombre} juega en ${jugador.id_equipo}, que no participa en este partido.` }])
    }
    if (await EstadisticaModel.get(partido.id_partido, data.id_futbolista)) {
      throw new HttpError(409, 'DUPLICATE', 'Ese jugador ya tiene estadísticas en este partido; modifícalas con PATCH')
    }
    res.status(201).json(await EstadisticaModel.create(partido.id_partido, data))
  }

  static async update (req, res) {
    const partido = await partidoDe(req)
    const idF = validated(validateIdFutbolista(req.params.idFutbolista))
    const cambios = validated(validatePartialEstadistica(req.body))
    const actual = await EstadisticaModel.get(partido.id_partido, idF)
    if (!actual) throw statNoEncontrada()
    res.json(await EstadisticaModel.update(
      partido.id_partido, idF, cambios.goles ?? actual.goles, cambios.asistencias ?? actual.asistencias
    ))
  }

  static async delete (req, res) {
    const partido = await partidoDe(req)
    const idF = validated(validateIdFutbolista(req.params.idFutbolista))
    if (!await EstadisticaModel.get(partido.id_partido, idF)) throw statNoEncontrada()
    await EstadisticaModel.delete(partido.id_partido, idF)
    res.status(204).send()
  }
}
