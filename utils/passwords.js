import { createHash, timingSafeEqual } from 'node:crypto'

// MODO COMPATIBLE CON LA APP DE JAVA: la columna usuarios.contrasena guarda SHA-256 en hexadecimal,
// igual que PasswordUtils.java. Cuando se retire la app de Java se cambia solo este archivo a bcrypt.
export const hashPassword = (plain) => createHash('sha256').update(plain, 'utf8').digest('hex')

export function verifyPassword (plain, storedHash) {
  const a = Buffer.from(hashPassword(plain), 'utf8')
  const b = Buffer.from(String(storedHash ?? ''), 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}
