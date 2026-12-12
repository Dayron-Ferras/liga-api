import 'dotenv/config'

// Falla al arrancar si falta algo crítico, en vez de fallar luego de forma rara.
const required = ['DB_HOST', 'DB_PORT', 'DB_DATABASE', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET']
const missing = required.filter((k) => !process.env[k])
if (missing.length > 0) {
  console.error(`Faltan variables en el archivo .env: ${missing.join(', ')}`)
  process.exit(1)
}
if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET debe tener al menos 32 caracteres.')
  process.exit(1)
}

export const env = {
  PORT: process.env.PORT ?? 1234,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '8h',
  CORS_ORIGINS: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
}
