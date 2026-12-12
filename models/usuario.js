import { pool } from '../config/db.js'

export class UsuarioModel {
  static async getByNombre (nombre) {
    const { rows } = await pool.query(
      'SELECT id, nombre, contrasena, rol FROM usuarios WHERE nombre = $1',
      [nombre]
    )
    return rows[0] ?? null
  }

  static async getById (id) {
    const { rows } = await pool.query('SELECT id, nombre, rol FROM usuarios WHERE id = $1', [id])
    return rows[0] ?? null
  }
}
