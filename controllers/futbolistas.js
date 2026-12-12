import { FutbolistaModel } from '../models/futbolista.js'
import { EstadisticaModel } from '../models/estadistica.js'
import { validateFiltrosFutbolistas, validateIdFutbolista } from '../schemas/futbolistas.js'
import { HttpError } from '../utils/httpError.js'
import { validated, escapeLike } from '../utils/validation.js'

export class FutbolistaController {
  static async getAll (req, res) {
    const f = validated(validateFiltrosFutbolistas(req.query))
    const patron = f.q ? `%${escapeLike(f.q)}%` : undefined
    res.json(await FutbolistaModel.getAll({ tipo: f.tipo, equipo: f.equipo, posicion: f.posicion, patron }))
  }

  static async getById (req, res) {
    const id = validated(validateIdFutbolista(req.params.id))
    const f = await FutbolistaModel.getById(id)
    if (!f) throw new HttpError(404, 'PLAYER_NOT_FOUND', 'Futbolista no encontrado')
    res.json(f)
  }

  // Historial del jugador partido a partido, con totales
  static async getEstadisticas (req, res) {
    const id = validated(validateIdFutbolista(req.params.id))
    const f = await FutbolistaModel.getById(id)
    if (!f) throw new HttpError(404, 'PLAYER_NOT_FOUND', 'Futbolista no encontrado')
    const partidos = await EstadisticaModel.getByJugador(id)
    res.json({
      id_futbolista: f.id_futbolista,
      nombre: f.nombre,
      id_equipo: f.id_equipo,
      totales: {
        partidos_registrados: partidos.length,
        goles: partidos.reduce((s, p) => s + p.goles, 0),
        asistencias: partidos.reduce((s, p) => s + p.asistencias, 0)
      },
      partidos
    })
  }
}
