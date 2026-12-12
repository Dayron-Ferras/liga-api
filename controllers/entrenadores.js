import { FutbolistaModel } from '../models/futbolista.js'
import { validateEntrenador, validatePartialEntrenador, validateIdFutbolista } from '../schemas/futbolistas.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'

const noEncontrado = () => new HttpError(404, 'COACH_NOT_FOUND', 'Entrenador no encontrado')
const idDe = (req) => validated(validateIdFutbolista(req.params.id))

async function exigirEquipo (nombre) {
  if (!await FutbolistaModel.existeEquipo(nombre)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'id_equipo', mensaje: `El equipo "${nombre}" no existe.` }])
  }
}

async function entrenadorExistente (id) {
  const actual = await FutbolistaModel.getById(id)
  if (!actual || actual.tipo !== 'ENTRENADOR') throw noEncontrado()
  return actual
}

export class EntrenadorController {
  static async create (req, res) {
    const data = validated(validateEntrenador(req.body))
    if (await FutbolistaModel.getById(data.id_futbolista)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe un futbolista con ese id')
    }
    await exigirEquipo(data.id_equipo)
    res.status(201).json(await FutbolistaModel.createEntrenador(data))
  }

  static async update (req, res) {
    const id = idDe(req)
    const cambios = validated(validatePartialEntrenador(req.body))
    const actual = await entrenadorExistente(id)

    const completo = validated(validateEntrenador({
      id_futbolista: id,
      nombre: cambios.nombre ?? actual.nombre,
      // el número es opcional en entrenadores: si no se envía se conserva el actual (si lo hay)
      ...((cambios.numero ?? actual.numero) != null && { numero: cambios.numero ?? actual.numero }),
      edad: cambios.edad ?? actual.edad,
      id_equipo: cambios.id_equipo ?? actual.id_equipo,
      anios_exp: cambios.anios_exp ?? actual.anios_exp
    }))
    if (completo.id_equipo !== actual.id_equipo) await exigirEquipo(completo.id_equipo)
    res.json(await FutbolistaModel.updateEntrenador(id, completo))
  }

  static async delete (req, res) {
    const id = idDe(req)
    await entrenadorExistente(id)
    await FutbolistaModel.delete(id)
    res.status(204).send()
  }
}
