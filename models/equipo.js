import { pool } from '../config/db.js'
import { urlImagenSql } from '../utils/imagenes.js'

const IMAGEN_URL = urlImagenSql('imagen')

// Usa las funciones SQL que ya existen en la BD (inserta_equipo, actualiza_equipo, elimina_equipo),
// igual que hacía la app de Java, y consultas parametrizadas ($1, $2...) contra inyección SQL.
export class EquipoModel {
  static async getAll ({ provincia } = {}) {
    const params = []
    let sql = `SELECT nombre_equipo, campeonatos_participados, campeonatos_ganados, mascota, provincia, ${IMAGEN_URL} FROM equipo`
    if (provincia) {
      params.push(provincia)
      sql += ' WHERE provincia ILIKE $1'
    }
    sql += ' ORDER BY nombre_equipo'
    const { rows } = await pool.query(sql, params)
    return rows
  }

  static async getByNombre (nombre) {
    const { rows } = await pool.query(
      `SELECT nombre_equipo, campeonatos_participados, campeonatos_ganados, mascota, provincia, ${IMAGEN_URL} FROM equipo WHERE nombre_equipo = $1`,
      [nombre]
    )
    return rows[0] ?? null
  }

  static async create (e) {
    await pool.query('SELECT inserta_equipo($1, $2, $3, $4, $5)', [
      e.nombre_equipo, e.campeonatos_participados, e.campeonatos_ganados, e.mascota, e.provincia
    ])
    return this.getByNombre(e.nombre_equipo)
  }

  static async update (nombre, input) {
    const actual = await this.getByNombre(nombre)
    if (!actual) return null
    const nuevo = { ...actual, ...input }
    await pool.query('SELECT actualiza_equipo($1, $2, $3, $4, $5)', [
      nombre, nuevo.campeonatos_participados, nuevo.campeonatos_ganados, nuevo.mascota, nuevo.provincia
    ])
    return this.getByNombre(nombre)
  }

  static async delete (nombre) {
    const actual = await this.getByNombre(nombre)
    if (!actual) return false
    await pool.query('SELECT elimina_equipo($1)', [nombre])
    return true
  }
}
