import { pool } from '../config/db.js'

const SELECT = `
  SELECT t.id_temporada, t.fecha_inicio, t.fecha_fin,
         COUNT(p.id_partido)::int AS total_partidos
  FROM temporada t
  LEFT JOIN partido p ON p.id_temporada = t.id_temporada`

export class TemporadaModel {
  static async getAll () {
    const { rows } = await pool.query(`${SELECT} GROUP BY t.id_temporada ORDER BY t.fecha_inicio DESC NULLS LAST, t.id_temporada DESC`)
    return rows
  }

  static async getById (id) {
    const { rows } = await pool.query(`${SELECT} WHERE t.id_temporada = $1 GROUP BY t.id_temporada`, [id])
    return rows[0] ?? null
  }

  static async create (t) {
    await pool.query('SELECT inserta_temporada($1, $2, $3)', [t.id_temporada, t.fecha_inicio, t.fecha_fin])
    return this.getById(t.id_temporada)
  }

  static async update (id, t) {
    await pool.query('SELECT actualiza_temporada($1, $2, $3)', [id, t.fecha_inicio, t.fecha_fin])
    return this.getById(id)
  }

  static async delete (id) {
    await pool.query('SELECT elimina_temporada($1)', [id])
  }
}
