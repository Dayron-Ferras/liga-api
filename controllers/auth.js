import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { UsuarioModel } from '../models/usuario.js'
import { validateLogin } from '../schemas/auth.js'
import { validateCambioPassword } from '../schemas/usuarios.js'
import { verifyPassword, hashPassword, huellaPassword } from '../utils/passwords.js'
import { claveIntento, exigirDisponible, registrarFallo, limpiar } from '../utils/loginAttempts.js'
import { HttpError } from '../utils/httpError.js'
import { validated } from '../utils/validation.js'

function firmarToken (usuario) {
  return jwt.sign(
    { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, ph: huellaPassword(usuario.contrasena) },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  )
}

export class AuthController {
  static async login (req, res) {
    const { nombre, contrasena } = validated(validateLogin(req.body))
    const clave = claveIntento(req, nombre)
    exigirDisponible(clave)

    const usuario = await UsuarioModel.getByNombre(nombre)
    // Mismo mensaje si falla el usuario o la contraseña: no revelamos cuál de los dos existe.
    if (!usuario || !verifyPassword(contrasena, usuario.contrasena)) {
      registrarFallo(clave)
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos')
    }
    limpiar(clave)
    res.json({ token: firmarToken(usuario), usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } })
  }

  static async me (req, res) {
    res.json({ usuario: req.user })
  }

  // Cualquier usuario con sesión puede cambiar SU propia contraseña
  static async cambiarPassword (req, res) {
    const { contrasena_actual: actual, contrasena_nueva: nueva } = validated(validateCambioPassword(req.body))
    const usuario = await UsuarioModel.getByIdConHash(req.user.id)

    const clave = claveIntento(req, `cambio:${usuario.nombre}`)
    exigirDisponible(clave)
    if (!verifyPassword(actual, usuario.contrasena)) {
      registrarFallo(clave)
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'La contraseña actual es incorrecta')
    }
    limpiar(clave)
    if (actual === nueva) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', [{ campo: 'contrasena_nueva', mensaje: 'La contraseña nueva debe ser distinta de la actual.' }])
    }

    await UsuarioModel.update(usuario.id, { nombre: usuario.nombre, hash: hashPassword(nueva), rol: usuario.rol })
    // Los tokens anteriores quedan anulados por el cambio de contraseña: se entrega uno nuevo
    const actualizado = await UsuarioModel.getByIdConHash(usuario.id)
    res.json({ mensaje: 'Contraseña actualizada', token: firmarToken(actualizado) })
  }
}
