import { pool } from '../config/db.js'

// Ejecuta varias operaciones como una sola: o se hacen todas o ninguna.
// "fn" recibe el cliente de la transacción y puede devolver un valor.
export async function enTransaccion (fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const resultado = await fn(client)
    await client.query('COMMIT')
    return resultado
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}
