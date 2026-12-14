import { pool } from '../config/db.js'
import { PartidoModel } from './partido.js'

// La columna de años de experiencia se llama "aÑos_exp"; se escribe con escape Unicode (ver models/futbolista.js)
const ANIOS = 'U&"a\\00D1os_exp"'

const ORDEN_POSICION = ['PORTERO', 'DEFENSA', 'CENTROCAMPISTA', 'DELANTERO']

export class ReporteModel {
  static async temporadaExiste (id) {
    const { rows } = await pool.query('SELECT id_temporada, fecha_inicio, fecha_fin FROM temporada WHERE id_temporada = $1', [id])
    return rows[0] ?? null
  }

  // Temporada más reciente (por fecha de inicio); sirve de valor por defecto
  static async temporadaReciente () {
    const { rows } = await pool.query('SELECT id_temporada, fecha_inicio, fecha_fin FROM temporada ORDER BY fecha_inicio DESC NULLS LAST, id_temporada DESC LIMIT 1')
    return rows[0] ?? null
  }

  // Une equipo + partidos + temporada (reutiliza la función de la base que ya usa la app de Java)
  static async posiciones (idTemporada) {
    const { rows } = await pool.query('SELECT * FROM tu_funcion_tabla_posiciones($1)', [idTemporada])
    return rows.map((r, i) => ({ posicion: i + 1, ...r }))
  }

  // Once ideal: usa equipo_todos_estrellas_ids() y las tablas de cada posición
  static async allStars () {
    const { rows } = await pool.query(
      `SELECT f.id_futbolista, f.nombre, f.numero, f.id_equipo, j.posicion,
              CASE j.posicion
                WHEN 'PORTERO' THEN po.atajadas - po.goles_encajados
                WHEN 'DEFENSA' THEN df.entradas + df.bloqueos
                WHEN 'CENTROCAMPISTA' THEN c.pases_completos + c.intercepciones
                WHEN 'DELANTERO' THEN d.tiros_puerta + j.goles
              END AS puntuacion
       FROM equipo_todos_estrellas_ids() e
       JOIN futbolista f ON f.id_futbolista = e.id_futbolista
       JOIN jugador j ON j.id_futbolista = f.id_futbolista
       LEFT JOIN portero po ON po.id_futbolista = f.id_futbolista
       LEFT JOIN defensa df ON df.id_futbolista = f.id_futbolista
       LEFT JOIN centrocampista c ON c.id_futbolista = f.id_futbolista
       LEFT JOIN delantero d ON d.id_futbolista = f.id_futbolista`
    )
    const orden = (p) => ORDEN_POSICION.indexOf(p)
    return rows.sort((a, b) => orden(a.posicion) - orden(b.posicion) || b.puntuacion - a.puntuacion || a.nombre.localeCompare(b.nombre))
  }

  // Ficha del equipo (nombre sin distinguir mayúsculas) con entrenador, plantilla y partidos
  static async estadoEquipo (nombre, idTemporada) {
    const { rows: eq } = await pool.query('SELECT * FROM equipo WHERE lower(nombre_equipo) = lower($1)', [nombre])
    if (!eq[0]) return null
    const { imagen, ...datosEquipo } = eq[0]
    const equipo = { ...datosEquipo, imagen_url: imagen ? `/imagenes/${imagen}` : null }

    const { rows: ent } = await pool.query(
      `SELECT f.id_futbolista, f.nombre, e.${ANIOS} AS anios_exp
       FROM futbolista f JOIN entrenador e ON e.id_futbolista = f.id_futbolista
       WHERE f.id_equipo = $1 ORDER BY f.nombre LIMIT 1`, [equipo.nombre_equipo])

    const { rows: plantilla } = await pool.query(
      `SELECT f.id_futbolista, f.nombre, f.numero, j.posicion, j.partidos_jugados, j.goles, j.asistencias
       FROM futbolista f JOIN jugador j ON j.id_futbolista = f.id_futbolista
       WHERE f.id_equipo = $1 ORDER BY j.goles DESC, f.nombre`, [equipo.nombre_equipo])

    const partidos = await PartidoModel.getAll({ equipo: equipo.nombre_equipo, ...(idTemporada && { temporada: idTemporada }) })

    const balance = { jugados: 0, ganados: 0, empatados: 0, perdidos: 0, goles_favor: 0, goles_contra: 0, puntos: 0 }
    for (const p of partidos) {
      const esLocal = p.equipo_local === equipo.nombre_equipo
      const gf = esLocal ? p.goles_local : p.goles_visitante
      const gc = esLocal ? p.goles_visitante : p.goles_local
      balance.jugados++
      balance.goles_favor += gf
      balance.goles_contra += gc
      if (gf > gc) { balance.ganados++; balance.puntos += 3 } else if (gf === gc) { balance.empatados++; balance.puntos += 1 } else balance.perdidos++
    }
    balance.diferencia_goles = balance.goles_favor - balance.goles_contra

    return { equipo, entrenador: ent[0] ?? null, plantilla, balance, partidos, goleador: plantilla[0] ?? null }
  }
}
