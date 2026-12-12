import { TemporadaModel } from '../models/temporada.js'
import { validateTemporada, validatePartialTemporada } from '../schemas/temporadas.js'
import { validateId } from '../schemas/common.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'

const noEncontrada = () => new HttpError(404, 'SEASON_NOT_FOUND', 'Temporada no encontrada')
const idDe = (req) => validated(validateId(req.params.id))

export class TemporadaController {
  static async getAll (req, res) {
    res.json(await TemporadaModel.getAll())
  }

  static async getById (req, res) {
    const temporada = await TemporadaModel.getById(idDe(req))
    if (!temporada) throw noEncontrada()
    res.json(temporada)
  }

  static async create (req, res) {
    const data = validated(validateTemporada(req.body))
    if (await TemporadaModel.getById(data.id_temporada)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe una temporada con ese id')
    }
    res.status(201).json(await TemporadaModel.create(data))
  }

  static async update (req, res) {
    const id = idDe(req)
    const data = validated(validatePartialTemporada(req.body))
    const actual = await TemporadaModel.getById(id)
    if (!actual) throw noEncontrada()

    const nueva = {
      fecha_inicio: data.fecha_inicio ?? actual.fecha_inicio,
      fecha_fin: data.fecha_fin ?? actual.fecha_fin
    }
    // La regla "fin posterior a inicio" también debe cumplirse combinando con lo ya guardado
    if (nueva.fecha_fin <= nueva.fecha_inicio) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'fecha_fin', mensaje: 'La fecha de fin debe ser posterior a la de inicio.' }])
    }
    res.json(await TemporadaModel.update(id, nueva))
  }

  static async delete (req, res) {
    const id = idDe(req)
    if (!await TemporadaModel.getById(id)) throw noEncontrada()
    await TemporadaModel.delete(id)
    res.status(204).send()
  }
}
