import { HttpError } from '../utils/httpError.js'

// Máximo de correos por usuario y hora (en memoria, se reinicia con el servidor). Evita usar la API para enviar spam.
const MAXIMO = 10
const VENTANA_MS = 60 * 60 * 1000
const envios = new Map()

export function limitarEnvios (req, res, next) {
  const ahora = Date.now()
  const recientes = (envios.get(req.user.id) ?? []).filter((t) => ahora - t < VENTANA_MS)
  if (recientes.length >= MAXIMO) {
    return next(new HttpError(429, 'TOO_MANY_EMAILS', `Límite de ${MAXIMO} correos por hora alcanzado. Intenta más tarde.`))
  }
  recientes.push(ahora)
  envios.set(req.user.id, recientes)
  next()
}
