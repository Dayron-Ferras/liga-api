import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'

// MODO COMPATIBLE CON LA APP DE JAVA: la columna usuarios.contrasena guarda SHA-256 en hexadecimal,
// igual que PasswordUtils.java. Cuando se retire la app de Java se cambia solo este archivo a bcrypt.
export const hashPassword = (plain) => createHash('sha256').update(plain, 'utf8').digest('hex')

export function verifyPassword (plain, storedHash) {
  const a = Buffer.from(hashPassword(plain), 'utf8')
  const b = Buffer.from(String(storedHash ?? ''), 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

// "Huella" de la contraseña guardada: va dentro del token. Si la contraseña cambia, la huella cambia
// y los tokens anteriores dejan de valer. Es un HMAC, así que no revela nada del hash guardado.
export const huellaPassword = (storedHash) =>
  createHmac('sha256', env.JWT_SECRET).update(String(storedHash ?? ''), 'utf8').digest('hex').slice(0, 16)
