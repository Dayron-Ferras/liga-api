import { UsuarioModel } from '../models/usuario.js'
import { validateUsuario, validatePartialUsuario, validateFiltrosUsuarios } from '../schemas/usuarios.js'
import { validateId } from '../schemas/common.js'
import { hashPassword } from '../utils/passwords.js'
import { HttpError } from '../utils/httpError.js'
import { validated, escapeLike } from '../utils/validation.js'

const noEncontrado = () => new HttpError(404, 'USER_NOT_FOUND', 'Usuario no encontrado')
const idDe = (req) => validated(validateId(req.params.id))

const nombreEnUso = () => new HttpError(409, 'DUPLICATE', 'Ya existe un usuario con ese nombre')
const ultimoAdmin = (accion) => new HttpError(409, 'LAST_ADMIN', `No se puede ${accion} al último administrador.`)

export class UsuarioController {
  static async getAll (req, res) {
    const f = validated(validateFiltrosUsuarios(req.query))
    res.json(await UsuarioModel.getAll({ rol: f.rol, patron: f.q ? `%${escapeLike(f.q)}%` : undefined }))
  }

  static async getById (req, res) {
    const u = await UsuarioModel.getById(idDe(req))
    if (!u) throw noEncontrado()
    res.json(u)
  }

  static async create (req, res) {
    const data = validated(validateUsuario(req.body))
    if (await UsuarioModel.existeNombre(data.nombre)) throw nombreEnUso()
    res.status(201).json(await UsuarioModel.create({ nombre: data.nombre, hash: hashPassword(data.contrasena), rol: data.rol }))
  }

  static async update (req, res) {
    const id = idDe(req)
    const cambios = validated(validatePartialUsuario(req.body))
    const actual = await UsuarioModel.getByIdConHash(id)
    if (!actual) throw noEncontrado()

    if (cambios.nombre && cambios.nombre !== actual.nombre && await UsuarioModel.existeNombre(cambios.nombre, id)) {
      throw nombreEnUso()
    }
    // No se puede dejar al sistema sin administradores
    if (cambios.rol && cambios.rol !== 'ADMIN' && actual.rol === 'ADMIN' && await UsuarioModel.contarAdminsExcepto(id) === 0) {
      throw ultimoAdmin('quitar el rol')
    }
    res.json(await UsuarioModel.update(id, {
      nombre: cambios.nombre ?? actual.nombre,
      hash: cambios.contrasena ? hashPassword(cambios.contrasena) : actual.contrasena,
      rol: cambios.rol ?? actual.rol
    }))
  }

  static async delete (req, res) {
    const id = idDe(req)
    const actual = await UsuarioModel.getById(id)
    if (!actual) throw noEncontrado()
    if (id === req.user.id) {
      throw new HttpError(409, 'CANNOT_DELETE_SELF', 'No puedes eliminar tu propia cuenta.')
    }
    if (actual.rol === 'ADMIN' && await UsuarioModel.contarAdminsExcepto(id) === 0) throw ultimoAdmin('eliminar')
    await UsuarioModel.delete(id)
    res.status(204).send()
  }
}
