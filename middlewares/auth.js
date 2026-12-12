import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { UsuarioModel } from '../models/usuario.js'
import { huellaPassword } from '../utils/passwords.js'
import { HttpError } from '../utils/httpError.js'

// Exige "Authorization: Bearer <token>" y deja el usuario en req.user.
// Además de verificar la firma, consulta la BD en cada petición: así, si el usuario se elimina,
// cambia de rol o cambia su contraseña, sus tokens anteriores dejan de funcionar al instante.
export async function authenticate (req, res, next) {
  try {
    const [type, token] = (req.headers.authorization ?? '').split(' ')
    if (type !== 'Bearer' || !token) throw new HttpError(401, 'NO_TOKEN', 'Debes iniciar sesión')

    let payload
    try {
      payload = jwt.verify(token, env.JWT_SECRET)
    } catch {
      throw new HttpError(401, 'INVALID_TOKEN', 'Sesión inválida o expirada')
    }

    const usuario = await UsuarioModel.getByIdConHash(payload.id)
    if (!usuario || payload.ph !== huellaPassword(usuario.contrasena)) {
      throw new HttpError(401, 'INVALID_TOKEN', 'Sesión inválida o expirada')
    }
    // El rol sale de la BD, no del token: un cambio de rol se aplica de inmediato
    req.user = { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }
    next()
  } catch (e) {
    next(e)
  }
}

// Uso: authorize('ADMIN')  → solo ese rol. Debe ir después de authenticate.
export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.rol)) {
    return next(new HttpError(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción'))
  }
  next()
}
