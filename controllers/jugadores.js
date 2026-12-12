import { FutbolistaModel } from '../models/futbolista.js'
import {
  validateJugador, validatePartialJugador, validateIdFutbolista, CAMPOS_POSICION, TODOS_CAMPOS_POSICION
} from '../schemas/futbolistas.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'

const noEncontrado = () => new HttpError(404, 'PLAYER_NOT_FOUND', 'Jugador no encontrado')
const idDe = (req) => validated(validateIdFutbolista(req.params.id))

async function exigirEquipo (nombre) {
  if (!await FutbolistaModel.existeEquipo(nombre)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'id_equipo', mensaje: `El equipo "${nombre}" no existe.` }])
  }
}

// Devuelve el jugador solo si existe Y es jugador (no entrenador)
async function jugadorExistente (id) {
  const actual = await FutbolistaModel.getById(id)
  if (!actual || actual.tipo !== 'JUGADOR') throw noEncontrado()
  return actual
}

export class JugadorController {
  static async create (req, res) {
    const data = validated(validateJugador(req.body))
    if (await FutbolistaModel.getById(data.id_futbolista)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe un futbolista con ese id')
    }
    await exigirEquipo(data.id_equipo)
    res.status(201).json(await FutbolistaModel.createJugador(data))
  }

  static async update (req, res) {
    const id = idDe(req)
    const cambios = validated(validatePartialJugador(req.body))
    const actual = await jugadorExistente(id)

    const nuevaPos = cambios.posicion ?? actual.posicion
    const cambiaPos = nuevaPos !== actual.posicion

    // Las estadísticas enviadas deben ser de la posición final del jugador
    const errores = TODOS_CAMPOS_POSICION
      .filter((c) => cambios[c] !== undefined && !CAMPOS_POSICION[nuevaPos].includes(c))
      .map((c) => ({ campo: c, mensaje: `El campo "${c}" no corresponde a un ${nuevaPos}.` }))
    if (errores.length > 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', errores)

    // Si cambia de posición, las estadísticas de la posición nueva empiezan en 0 salvo que se envíen
    const stats = {}
    for (const c of CAMPOS_POSICION[nuevaPos]) {
      stats[c] = cambios[c] ?? (cambiaPos ? 0 : actual.estadisticas_posicion[c])
    }

    // Se valida el jugador completo (cambios + lo guardado) con las mismas reglas que al crearlo
    const completo = validated(validateJugador({
      id_futbolista: id,
      nombre: cambios.nombre ?? actual.nombre,
      numero: cambios.numero ?? actual.numero,
      edad: cambios.edad ?? actual.edad,
      id_equipo: cambios.id_equipo ?? actual.id_equipo,
      partidos_jugados: cambios.partidos_jugados ?? actual.partidos_jugados,
      goles: cambios.goles ?? actual.goles,
      asistencias: cambios.asistencias ?? actual.asistencias,
      posicion: nuevaPos,
      ...stats
    }))

    if (completo.id_equipo !== actual.id_equipo) {
      await exigirEquipo(completo.id_equipo)
      if (await FutbolistaModel.contarEstadisticasPartido(id) > 0) {
        throw new HttpError(409, 'IN_USE', 'El jugador tiene estadísticas en partidos con su equipo actual. No se puede cambiar de equipo mientras las conserve.')
      }
    }
    res.json(await FutbolistaModel.updateJugador(id, actual, completo))
  }

  static async delete (req, res) {
    const id = idDe(req)
    await jugadorExistente(id)
    if (await FutbolistaModel.contarEstadisticasPartido(id) > 0) {
      throw new HttpError(409, 'IN_USE', 'No se puede eliminar al jugador porque tiene estadísticas registradas en partidos. Elimina primero esas estadísticas.')
    }
    await FutbolistaModel.delete(id)
    res.status(204).send()
  }
}
