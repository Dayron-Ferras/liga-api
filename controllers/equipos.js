import { EquipoModel } from '../models/equipo.js'
import { validateEquipo, validatePartialEquipo } from '../schemas/equipos.js'
import { HttpError } from '../utils/httpError.js'

const zodDetails = (error) => error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }))

export class EquipoController {
  static async getAll (req, res) {
    const { provincia } = req.query
    res.json(await EquipoModel.getAll({ provincia: typeof provincia === 'string' ? provincia : undefined }))
  }

  static async getByNombre (req, res) {
    const equipo = await EquipoModel.getByNombre(req.params.nombre)
    if (!equipo) throw new HttpError(404, 'TEAM_NOT_FOUND', 'Equipo no encontrado')
    res.json(equipo)
  }

  static async create (req, res) {
    const result = validateEquipo(req.body)
    if (!result.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', zodDetails(result.error))
    if (await EquipoModel.getByNombre(result.data.nombre_equipo)) {
      throw new HttpError(409, 'DUPLICATE', 'Ya existe un equipo con ese nombre')
    }
    res.status(201).json(await EquipoModel.create(result.data))
  }

  static async update (req, res) {
    const result = validatePartialEquipo(req.body)
    if (!result.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', zodDetails(result.error))
    const actual = await EquipoModel.getByNombre(req.params.nombre)
    if (!actual) throw new HttpError(404, 'TEAM_NOT_FOUND', 'Equipo no encontrado')
    // la regla "ganados <= participados" también debe cumplirse con los datos ya guardados
    const merged = { ...actual, ...result.data }
    if (merged.campeonatos_ganados > merged.campeonatos_participados) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'campeonatos_ganados', mensaje: 'Los campeonatos ganados no pueden superar a los participados.' }])
    }
    res.json(await EquipoModel.update(req.params.nombre, result.data))
  }

  static async delete (req, res) {
    const ok = await EquipoModel.delete(req.params.nombre)
    if (!ok) throw new HttpError(404, 'TEAM_NOT_FOUND', 'Equipo no encontrado')
    res.status(204).send()
  }
}
