import { pool } from '../config/db.js'

// "resultado" se calcula siempre a partir de los goles para que nunca contradiga a los marcadores
const SELECT = `
  SELECT p.id_partido, p.fecha, p.id_temporada, ep.nombre_estadio,
         ip.equipo_local, ip.equipo_visitante,
         ip.goles_local, ip.goles_visitante,
         COALESCE(ip.asistencias_local, 0) AS asistencias_local,
         COALESCE(ip.asistencias_visitante, 0) AS asistencias_visitante,
         ip.goles_local || '-' || ip.goles_visitante AS resultado
  FROM partido p
  LEFT JOIN informacion_partido ip ON ip.id_partido = p.id_partido
  LEFT JOIN estadio_partido ep ON ep.id_partido = p.id_partido`

export class PartidoModel {
  static async getAll (f = {}) {
    const where = []
    const params = []
    const add = (sql, valor) => { params.push(valor); where.push(sql.replace('?', `$${params.length}`)) }

    if (f.temporada !== undefined) add('p.id_temporada = ?', f.temporada)
    if (f.estadio) add('lower(ep.nombre_estadio) = lower(?)', f.estadio)
    if (f.fecha) add('p.fecha = ?::date', f.fecha)
    if (f.desde) add('p.fecha >= ?::date', f.desde)
    if (f.hasta) add('p.fecha <= ?::date', f.hasta)
    if (f.local) add('lower(ip.equipo_local) = lower(?)', f.local)
    if (f.visitante) add('lower(ip.equipo_visitante) = lower(?)', f.visitante)
    if (f.equipo && f.rival) {
      // enfrentamientos entre dos equipos, sea cual sea el local
      params.push(f.equipo, f.rival)
      const a = `$${params.length - 1}`
      const b = `$${params.length}`
      where.push(`((lower(ip.equipo_local) = lower(${a}) AND lower(ip.equipo_visitante) = lower(${b}))
                OR (lower(ip.equipo_local) = lower(${b}) AND lower(ip.equipo_visitante) = lower(${a})))`)
    } else if (f.equipo) {
      params.push(f.equipo)
      const n = `$${params.length}`
      where.push(`(lower(ip.equipo_local) = lower(${n}) OR lower(ip.equipo_visitante) = lower(${n}))`)
    }

    const sql = `${SELECT}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY p.fecha DESC, p.id_partido`
    const { rows } = await pool.query(sql, params)
    return rows
  }

  static async getById (id) {
    const { rows } = await pool.query(`${SELECT} WHERE p.id_partido = $1`, [id])
    return rows[0] ?? null
  }

  // Jugadores con estadísticas en el partido (relación muchos a muchos futbolista–partido)
  static async getJugadores (id) {
    const { rows } = await pool.query(
      `SELECT es.id_futbolista, f.nombre, f.id_equipo, es.goles, es.asistencias
       FROM estadisticas_partido es
       JOIN futbolista f ON f.id_futbolista = es.id_futbolista
       WHERE es.id_partido = $1
       ORDER BY f.id_equipo, f.nombre`,
      [id]
    )
    return rows
  }

  // Comprueba que existan las referencias antes de insertar, para dar mensajes claros
  static async existenReferencias ({ equipo_local, equipo_visitante, nombre_estadio, id_temporada }) {
    const { rows } = await pool.query(
      `SELECT
         EXISTS (SELECT 1 FROM equipo WHERE nombre_equipo = $1) AS equipo_local,
         EXISTS (SELECT 1 FROM equipo WHERE nombre_equipo = $2) AS equipo_visitante,
         EXISTS (SELECT 1 FROM estadio WHERE nombre = $3) AS nombre_estadio,
         EXISTS (SELECT 1 FROM temporada WHERE id_temporada = $4) AS id_temporada`,
      [equipo_local, equipo_visitante, nombre_estadio, id_temporada]
    )
    return rows[0]
  }

  // Jugadores con estadísticas en este partido cuyo equipo no sería ninguno de los dos que lo juegan
  static async contarJugadoresAjenos (id, local, visitante) {
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS n
       FROM estadisticas_partido es
       JOIN futbolista f ON f.id_futbolista = es.id_futbolista
       WHERE es.id_partido = $1 AND f.id_equipo NOT IN ($2, $3)`,
      [id, local, visitante]
    )
    return rows[0].n
  }

  static async create (p) {
    await pool.query('SELECT inserta_partido($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)', [
      p.id_partido, p.fecha, `${p.goles_local}-${p.goles_visitante}`, p.id_temporada, p.nombre_estadio,
      p.equipo_local, p.equipo_visitante, p.goles_local, p.goles_visitante, p.asistencias_local, p.asistencias_visitante
    ])
    return this.getById(p.id_partido)
  }

  static async update (id, p) {
    await pool.query('SELECT actualiza_partido($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)', [
      id, p.fecha, `${p.goles_local}-${p.goles_visitante}`, p.id_temporada, p.nombre_estadio,
      p.equipo_local, p.equipo_visitante, p.goles_local, p.goles_visitante, p.asistencias_local, p.asistencias_visitante
    ])
    return this.getById(id)
  }

  static async delete (id) {
    await pool.query('SELECT elimina_partido($1)', [id])
  }
}
