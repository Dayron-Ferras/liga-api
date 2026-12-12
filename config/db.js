import pg from 'pg'
import './env.js'

// Las columnas DATE se devuelven como texto 'YYYY-MM-DD'. Si no, pg crea objetos Date y,
// al convertirlos a JSON, la fecha puede "correrse" un día por la zona horaria.
pg.types.setTypeParser(1082, (valor) => valor)

export const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_DATABASE,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 10
})

// Evita que un error de una conexión inactiva tumbe el servidor
pool.on('error', (err) => console.error('Error en el pool de PostgreSQL:', err.message))
