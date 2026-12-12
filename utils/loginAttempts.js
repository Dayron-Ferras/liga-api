import { HttpError } from './httpError.js'

// Límite de intentos fallidos de login (en memoria, suficiente para un solo servidor).
// Se cuenta por IP + nombre de usuario para frenar adivinar contraseñas sin bloquear a todos.
const MAX_FALLOS = 5
const VENTANA_MS = 15 * 60 * 1000
const intentos = new Map() // clave -> { fallos, desde }

const ahora = () => Date.now()
export const claveIntento = (req, nombre) => `${req.ip}|${String(nombre).toLowerCase()}`

export function exigirDisponible (clave) {
  const r = intentos.get(clave)
  if (!r) return
  if (ahora() - r.desde > VENTANA_MS) { intentos.delete(clave); return }
  if (r.fallos >= MAX_FALLOS) {
    const minutos = Math.ceil((VENTANA_MS - (ahora() - r.desde)) / 60000)
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', `Demasiados intentos fallidos. Inténtalo de nuevo en ${minutos} minuto(s).`)
  }
}

export function registrarFallo (clave) {
  const r = intentos.get(clave)
  if (!r || ahora() - r.desde > VENTANA_MS) intentos.set(clave, { fallos: 1, desde: ahora() })
  else r.fallos += 1
}

export const limpiar = (clave) => intentos.delete(clave)

// Limpieza periódica para que el mapa no crezca sin límite
setInterval(() => {
  for (const [k, r] of intentos) if (ahora() - r.desde > VENTANA_MS) intentos.delete(k)
}, 5 * 60 * 1000).unref()
