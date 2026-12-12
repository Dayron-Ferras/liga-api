import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { UsuarioModel } from '../models/usuario.js'
import { validateLogin } from '../schemas/auth.js'
import { verifyPassword } from '../utils/passwords.js'
import { HttpError } from '../utils/httpError.js'

export class AuthController {
  static async login (req, res) {
    const result = validateLogin(req.body)
    if (!result.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', result.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })))
    }
    const { nombre, contrasena } = result.data

    const usuario = await UsuarioModel.getByNombre(nombre)
    // Mismo mensaje si falla el usuario o la contraseña: no revelamos cuál de los dos existe.
    if (!usuario || !verifyPassword(contrasena, usuario.contrasena)) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos')
    }

    const token = jwt.sign(
      { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN }
    )
    res.json({ token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } })
  }

  static async me (req, res) {
    res.json({ usuario: req.user })
  }
}
