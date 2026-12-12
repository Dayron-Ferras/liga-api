import { pool } from '../config/db.js'

// Las consultas públicas NUNCA devuelven la contraseña (hash).
const PUBLICO = 'id, nombre, rol'

export class UsuarioModel {
  static async getAll ({ rol, patron } = {}) {
    const where = []
    const params = []
    if (rol) { params.push(rol); where.push(`rol = $${params.length}`) }
    if (patron) { params.push(patron); where.push(`nombre ILIKE $${params.length}`) }
    const { rows } = await pool.query(
      `SELECT ${PUBLICO} FROM usuarios${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY id`,
      params
    )
    return rows
  }

  static async getById (id) {
    const { rows } = await pool.query(`SELECT ${PUBLICO} FROM usuarios WHERE id = $1`, [id])
    return rows[0] ?? null
  }

  // Uso interno (login, sesión, cambio de contraseña): incluye el hash
  static async getByIdConHash (id) {
    const { rows } = await pool.query('SELECT id, nombre, contrasena, rol FROM usuarios WHERE id = $1', [id])
    return rows[0] ?? null
  }

  static async getByNombre (nombre) {
    const { rows } = await pool.query('SELECT id, nombre, contrasena, rol FROM usuarios WHERE nombre = $1', [nombre])
    return rows[0] ?? null
  }

  // ¿Existe otro usuario con ese nombre, sin distinguir mayúsculas? (excluye al propio usuario al modificar)
  static async existeNombre (nombre, exceptoId = null) {
    const { rows } = await pool.query(
      'SELECT 1 FROM usuarios WHERE lower(nombre) = lower($1) AND ($2::int IS NULL OR id <> $2)',
      [nombre, exceptoId]
    )
    return rows.length > 0
  }

  static async contarAdminsExcepto (id) {
    const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM usuarios WHERE rol = 'ADMIN' AND id <> $1", [id])
    return rows[0].n
  }

  // Usa las funciones que ya tenía la BD (las mismas que usa la app de Java)
  static async create ({ nombre, hash, rol }) {
    const { rows } = await pool.query('SELECT insertar_usuario($1, $2, $3) AS id', [nombre, hash, rol])
    return this.getById(rows[0].id)
  }

  static async update (id, { nombre, hash, rol }) {
    await pool.query('SELECT actualizar_usuario($1, $2, $3, $4)', [id, nombre, hash, rol])
    return this.getById(id)
  }

  static async delete (id) {
    await pool.query('SELECT eliminar_usuario($1)', [id])
  }
}
