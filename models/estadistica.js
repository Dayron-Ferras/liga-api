import { pool } from '../config/db.js'
import { enTransaccion } from '../utils/transaction.js'
import { HttpError } from '../utils/httpError.js'

const SELECT = `
  SELECT es.id_partido, es.id_futbolista, f.nombre, f.id_equipo, f.numero, j.posicion,
         es.goles, es.asistencias
  FROM estadisticas_partido es
  JOIN futbolista f ON f.id_futbolista = es.id_futbolista
  LEFT JOIN jugador j ON j.id_futbolista = es.id_futbolista`

// Comprueba que, con los valores nuevos, los jugadores de un equipo no sumen más goles ni asistencias
// de los que el propio partido registra para ese equipo. Excluye al jugador que se está guardando.
async function verificarTopes (db, idPartido, idFutbolista, goles, asistencias) {
  const { rows } = await db.query(
    `SELECT f.id_equipo,
            CASE WHEN f.id_equipo = ip.equipo_local THEN ip.goles_local ELSE ip.goles_visitante END AS tope_goles,
            CASE WHEN f.id_equipo = ip.equipo_local THEN COALESCE(ip.asistencias_local, 0) ELSE COALESCE(ip.asistencias_visitante, 0) END AS tope_asistencias,
            (SELECT COALESCE(SUM(es.goles), 0)::int FROM estadisticas_partido es
               JOIN futbolista f2 ON f2.id_futbolista = es.id_futbolista
              WHERE es.id_partido = $1 AND f2.id_equipo = f.id_equipo AND es.id_futbolista <> $2) AS otros_goles,
            (SELECT COALESCE(SUM(es.asistencias), 0)::int FROM estadisticas_partido es
               JOIN futbolista f2 ON f2.id_futbolista = es.id_futbolista
              WHERE es.id_partido = $1 AND f2.id_equipo = f.id_equipo AND es.id_futbolista <> $2) AS otras_asistencias
     FROM futbolista f
     JOIN informacion_partido ip ON ip.id_partido = $1
     WHERE f.id_futbolista = $2`,
    [idPartido, idFutbolista]
  )
  const r = rows[0]
  if (!r) return
  const errores = []
  if (r.otros_goles + goles > r.tope_goles) {
    errores.push({ campo: 'goles', mensaje: `Los jugadores de ${r.id_equipo} sumarían ${r.otros_goles + goles} goles, pero el equipo marcó ${r.tope_goles} en este partido.` })
  }
  if (r.otras_asistencias + asistencias > r.tope_asistencias) {
    errores.push({ campo: 'asistencias', mensaje: `Los jugadores de ${r.id_equipo} sumarían ${r.otras_asistencias + asistencias} asistencias, pero el equipo registró ${r.tope_asistencias} en este partido.` })
  }
  if (errores.length > 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', errores)
}

// Bloquea la fila del partido mientras dura la transacción, para que dos peticiones simultáneas
// no se salten el tope de goles entre las dos.
const bloquearPartido = (db, idPartido) => db.query('SELECT 1 FROM partido WHERE id_partido = $1 FOR UPDATE', [idPartido])

export class EstadisticaModel {
  static async getByPartido (idPartido) {
    const { rows } = await pool.query(`${SELECT} WHERE es.id_partido = $1 ORDER BY f.id_equipo, f.nombre`, [idPartido])
    return rows
  }

  static async get (idPartido, idFutbolista) {
    const { rows } = await pool.query(`${SELECT} WHERE es.id_partido = $1 AND es.id_futbolista = $2`, [idPartido, idFutbolista])
    return rows[0] ?? null
  }

  // Historial de un jugador: sus partidos, con el rival y el marcador
  static async getByJugador (idFutbolista) {
    const { rows } = await pool.query(
      `SELECT es.id_partido, p.fecha, p.id_temporada, ip.equipo_local, ip.equipo_visitante,
              ip.goles_local || '-' || ip.goles_visitante AS resultado,
              es.goles, es.asistencias
       FROM estadisticas_partido es
       JOIN partido p ON p.id_partido = es.id_partido
       LEFT JOIN informacion_partido ip ON ip.id_partido = es.id_partido
       WHERE es.id_futbolista = $1
       ORDER BY p.fecha DESC, es.id_partido`,
      [idFutbolista]
    )
    return rows
  }

  static async create (idPartido, e) {
    await enTransaccion(async (db) => {
      await bloquearPartido(db, idPartido)
      await verificarTopes(db, idPartido, e.id_futbolista, e.goles, e.asistencias)
      await db.query('SELECT inserta_estadistica_partido($1, $2, $3, $4)', [idPartido, e.id_futbolista, e.goles, e.asistencias])
    })
    return this.get(idPartido, e.id_futbolista)
  }

  static async update (idPartido, idFutbolista, goles, asistencias) {
    await enTransaccion(async (db) => {
      await bloquearPartido(db, idPartido)
      await verificarTopes(db, idPartido, idFutbolista, goles, asistencias)
      await db.query('SELECT actualiza_estadisticas_partido($1, $2, $3, $4)', [idPartido, idFutbolista, goles, asistencias])
    })
    return this.get(idPartido, idFutbolista)
  }

  static async delete (idPartido, idFutbolista) {
    await pool.query('SELECT elimina_estadistica_partido($1, $2)', [idPartido, idFutbolista])
  }

  // Suma de goles y asistencias de los jugadores de cada equipo en un partido (para validar al editar el partido)
  static async sumasPorEquipo (idPartido) {
    const { rows } = await pool.query(
      `SELECT f.id_equipo, COALESCE(SUM(es.goles), 0)::int AS goles, COALESCE(SUM(es.asistencias), 0)::int AS asistencias
       FROM estadisticas_partido es
       JOIN futbolista f ON f.id_futbolista = es.id_futbolista
       WHERE es.id_partido = $1
       GROUP BY f.id_equipo`,
      [idPartido]
    )
    return rows
  }
}
