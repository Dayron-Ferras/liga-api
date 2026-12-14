import { pool } from '../config/db.js'
import { urlImagenSql } from '../utils/imagenes.js'

const SELECT = `
  SELECT e.nombre, e.capacidad_max, e.audiencia_total, ${urlImagenSql('e.imagen')},
         COUNT(ep.id_partido)::int AS total_partidos
  FROM estadio e
  LEFT JOIN estadio_partido ep ON ep.nombre_estadio = e.nombre`

export class EstadioModel {
  // "patron" es opcional y sirve para buscar/autocompletar por parte del nombre
  static async getAll ({ patron } = {}) {
    const { rows } = await pool.query(
      `${SELECT} WHERE ($1::text IS NULL OR e.nombre ILIKE $1) GROUP BY e.nombre ORDER BY e.nombre`,
      [patron ?? null]
    )
    return rows
  }

  static async getByNombre (nombre) {
    const { rows } = await pool.query(`${SELECT} WHERE e.nombre = $1 GROUP BY e.nombre`, [nombre])
    return rows[0] ?? null
  }

  static async create (e) {
    await pool.query('SELECT inserta_estadio($1, $2, $3)', [e.nombre, e.capacidad_max, e.audiencia_total])
    return this.getByNombre(e.nombre)
  }

  static async update (nombreActual, nuevo) {
    await pool.query('SELECT actualiza_estadio($1, $2, $3, $4)', [
      nombreActual, nuevo.nombre, nuevo.capacidad_max, nuevo.audiencia_total
    ])
    return this.getByNombre(nuevo.nombre)
  }

  static async delete (nombre) {
    await pool.query('SELECT elimina_estadio($1)', [nombre])
  }
}
