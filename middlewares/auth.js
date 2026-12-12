import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { HttpError } from '../utils/httpError.js'

// Exige "Authorization: Bearer <token>" y deja el usuario en req.user
export function authenticate (req, res, next) {
  const header = req.headers.authorization ?? ''
  const [type, token] = header.split(' ')
  if (type !== 'Bearer' || !token) {
    return next(new HttpError(401, 'NO_TOKEN', 'Debes iniciar sesión'))
  }
  try {
    const payload = jwt.verify(token, env.JWT_SECRET)
    req.user = { id: payload.id, nombre: payload.nombre, rol: payload.rol }
    next()
  } catch {
    next(new HttpError(401, 'INVALID_TOKEN', 'Sesión inválida o expirada'))
  }
}

// Uso: authorize('ADMIN')  → solo ese rol. Debe ir después de authenticate.
export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.rol)) {
    return next(new HttpError(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción'))
  }
  next()
}
