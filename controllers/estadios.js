import { EstadioModel } from '../models/estadio.js'
import { validateEstadio, validatePartialEstadio } from '../schemas/estadios.js'
import { HttpError } from '../utils/httpError.js'
import { validated, escapeLike } from '../utils/validation.js'

const noEncontrado = () => new HttpError(404, 'STADIUM_NOT_FOUND', 'Estadio no encontrado')

export class EstadioController {
  static async getAll (req, res) {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const patron = q ? `%${escapeLike(q.slice(0, 50))}%` : undefined
    res.json(await EstadioModel.getAll({ patron }))
  }

  static async getByNombre (req, res) {
    const estadio = await EstadioModel.getByNombre(req.params.nombre)
    if (!estadio) throw noEncontrado()
    res.json(estadio)
  }

  static async create (req, res) {
    const data = validated(validateEstadio(req.body))
    if (await EstadioModel.getByNombre(data.nombre)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe un estadio con ese nombre')
    }
    res.status(201).json(await EstadioModel.create(data))
  }

  static async update (req, res) {
    const data = validated(validatePartialEstadio(req.body))
    const actual = await EstadioModel.getByNombre(req.params.nombre)
    if (!actual) throw noEncontrado()

    if (data.nombre && data.nombre !== actual.nombre && await EstadioModel.getByNombre(data.nombre)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe un estadio con ese nombre')
    }
    const nuevo = {
      nombre: data.nombre ?? actual.nombre,
      capacidad_max: data.capacidad_max ?? actual.capacidad_max,
      audiencia_total: data.audiencia_total ?? actual.audiencia_total
    }
    res.json(await EstadioModel.update(actual.nombre, nuevo))
  }

  static async delete (req, res) {
    if (!await EstadioModel.getByNombre(req.params.nombre)) throw noEncontrado()
    await EstadioModel.delete(req.params.nombre)
    res.status(204).send()
  }
}
