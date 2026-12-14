import { pool } from '../config/db.js'
import { urlImagenSql } from '../utils/imagenes.js'
import { enTransaccion } from '../utils/transaction.js'

// La columna de años de experiencia se llama "aÑos_exp" en la BD; se escribe con escape Unicode
// para que este archivo no dependa de la codificación del editor.
const ANIOS = 'U&"a\\00D1os_exp"'

const SELECT_LISTA = `
  SELECT f.id_futbolista, f.nombre, f.numero, f.edad, f.tipo, f.id_equipo, ${urlImagenSql('f.imagen')},
         j.posicion, j.partidos_jugados, j.goles, j.asistencias,
         CASE WHEN j.id_futbolista IS NULL THEN NULL
              WHEN COALESCE(j.partidos_jugados, 0) > 0 THEN round(j.goles::numeric / j.partidos_jugados, 2)::float8
              ELSE 0 END AS promedio_goles,
         e.${ANIOS} AS anios_exp
  FROM futbolista f
  LEFT JOIN jugador j ON j.id_futbolista = f.id_futbolista
  LEFT JOIN entrenador e ON e.id_futbolista = f.id_futbolista`

const SELECT_DETALLE = `
  SELECT f.id_futbolista, f.nombre, f.numero, f.edad, f.tipo, f.id_equipo, ${urlImagenSql('f.imagen')},
         j.posicion, j.partidos_jugados, j.goles, j.asistencias,
         CASE WHEN j.id_futbolista IS NULL THEN NULL
              WHEN COALESCE(j.partidos_jugados, 0) > 0 THEN round(j.goles::numeric / j.partidos_jugados, 2)::float8
              ELSE 0 END AS promedio_goles,
         e.${ANIOS} AS anios_exp,
         d.tiros_puerta, c.pases_completos, c.intercepciones, df.entradas, df.bloqueos, po.atajadas, po.goles_encajados
  FROM futbolista f
  LEFT JOIN jugador j ON j.id_futbolista = f.id_futbolista
  LEFT JOIN entrenador e ON e.id_futbolista = f.id_futbolista
  LEFT JOIN delantero d ON d.id_futbolista = f.id_futbolista
  LEFT JOIN centrocampista c ON c.id_futbolista = f.id_futbolista
  LEFT JOIN defensa df ON df.id_futbolista = f.id_futbolista
  LEFT JOIN portero po ON po.id_futbolista = f.id_futbolista`

const CAMPOS_POSICION = {
  DELANTERO: ['tiros_puerta'],
  CENTROCAMPISTA: ['pases_completos', 'intercepciones'],
  DEFENSA: ['entradas', 'bloqueos'],
  PORTERO: ['atajadas', 'goles_encajados']
}
const COLUMNAS_POSICION = Object.values(CAMPOS_POSICION).flat()

// Agrupa las estadísticas de la posición del jugador en un objeto aparte
function armarDetalle (row) {
  if (!row) return null
  const { tiros_puerta, pases_completos, intercepciones, entradas, bloqueos, atajadas, goles_encajados, ...base } = row
  const crudo = { tiros_puerta, pases_completos, intercepciones, entradas, bloqueos, atajadas, goles_encajados }
  if (base.tipo === 'JUGADOR') {
    base.estadisticas_posicion = Object.fromEntries((CAMPOS_POSICION[base.posicion] ?? []).map((c) => [c, crudo[c]]))
  }
  return base
}

export class FutbolistaModel {
  static async getAll ({ tipo, equipo, posicion, patron } = {}) {
    const where = []
    const params = []
    const add = (sql, valor) => { params.push(valor); where.push(sql.replace('?', `$${params.length}`)) }
    if (tipo) add('f.tipo = ?', tipo)
    if (equipo) add('lower(f.id_equipo) = lower(?)', equipo)
    if (posicion) add('j.posicion = ?', posicion)
    if (patron) add('f.nombre ILIKE ?', patron)
    const { rows } = await pool.query(
      `${SELECT_LISTA}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY f.id_equipo, f.tipo DESC, f.nombre`,
      params
    )
    return rows
  }

  static async getById (id) {
    const { rows } = await pool.query(`${SELECT_DETALLE} WHERE f.id_futbolista = $1`, [id])
    return armarDetalle(rows[0])
  }

  static async existeEquipo (nombre) {
    const { rows } = await pool.query('SELECT 1 FROM equipo WHERE nombre_equipo = $1', [nombre])
    return rows.length > 0
  }

  static async contarEstadisticasPartido (id) {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM estadisticas_partido WHERE id_futbolista = $1', [id])
    return rows[0].n
  }

  // ---------- Jugadores ----------
  static async createJugador (j) {
    await pool.query('SELECT inserta_jugador_completo($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)', [
      j.id_futbolista, j.nombre, j.numero, j.edad, j.id_equipo, j.posicion,
      j.partidos_jugados, j.goles, j.asistencias, 0,
      j.tiros_puerta ?? 0, j.pases_completos ?? 0, j.intercepciones ?? 0,
      j.entradas ?? 0, j.bloqueos ?? 0, j.atajadas ?? 0, j.goles_encajados ?? 0
    ])
    return this.getById(j.id_futbolista)
  }

  // "actual" es el jugador antes del cambio y "j" el jugador completo ya combinado
  static async updateJugador (id, actual, j) {
    await enTransaccion(async (db) => {
      await db.query('SELECT actualizar_futbolista($1, $2, $3, $4, $5, $6)', [id, j.nombre, j.numero, j.edad, 'JUGADOR', j.id_equipo])
      // el promedio de goles lo recalcula el trigger de la BD
      await db.query('SELECT actualizar_jugador($1, $2, $3, $4, $5, $6)', [id, j.partidos_jugados, j.goles, j.asistencias, actual.posicion, 0])

      if (j.posicion !== actual.posicion) {
        await db.query('SELECT actualiza_jugador_posicion($1, $2, $3, $4, $5, $6, $7, $8, $9)', [
          id, j.posicion,
          j.tiros_puerta ?? 0, j.pases_completos ?? 0, j.intercepciones ?? 0,
          j.entradas ?? 0, j.bloqueos ?? 0, j.atajadas ?? 0, j.goles_encajados ?? 0
        ])
      } else if (j.posicion === 'DELANTERO') {
        await db.query('SELECT actualiza_delantero($1, $2)', [id, j.tiros_puerta])
      } else if (j.posicion === 'CENTROCAMPISTA') {
        await db.query('SELECT actualiza_centrocampista($1, $2, $3)', [id, j.pases_completos, j.intercepciones])
      } else if (j.posicion === 'DEFENSA') {
        await db.query('SELECT actualiza_defensa($1, $2, $3)', [id, j.entradas, j.bloqueos])
      } else if (j.posicion === 'PORTERO') {
        await db.query('SELECT actualizar_portero($1, $2, $3)', [id, j.atajadas, j.goles_encajados])
      }
    })
    return this.getById(id)
  }

  // ---------- Entrenadores ----------
  static async createEntrenador (e) {
    await pool.query('SELECT crear_entrenador_completo($1, $2, $3, $4, $5, $6)', [
      e.id_futbolista, e.nombre, e.numero ?? null, e.edad, e.id_equipo, e.anios_exp
    ])
    return this.getById(e.id_futbolista)
  }

  static async updateEntrenador (id, e) {
    await enTransaccion(async (db) => {
      await db.query('SELECT actualizar_futbolista($1, $2, $3, $4, $5, $6)', [id, e.nombre, e.numero ?? null, e.edad, 'ENTRENADOR', e.id_equipo])
      await db.query('SELECT actualiza_entrenador($1, $2)', [id, e.anios_exp])
    })
    return this.getById(id)
  }

  // Borra al futbolista y todo lo que cuelga de él (usa la función existente de la BD)
  static async delete (id) {
    await pool.query('SELECT elimina_futbolista($1)', [id])
  }
}
