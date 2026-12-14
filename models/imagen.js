import { pool } from '../config/db.js'

// Tablas y claves permitidas (lista fija: nada de lo que envíe el usuario se escribe como nombre de tabla)
const ENTIDADES = {
  equipos: { tabla: 'equipo', pk: 'nombre_equipo' },
  futbolistas: { tabla: 'futbolista', pk: 'id_futbolista' },
  estadios: { tabla: 'estadio', pk: 'nombre' }
}

export class ImagenModel {
  // Devuelve null si el registro no existe; si existe, el nombre de su imagen actual (o null)
  static async actual (entidad, clave) {
    const { tabla, pk } = ENTIDADES[entidad]
    const { rows } = await pool.query(`SELECT imagen FROM ${tabla} WHERE ${pk} = $1`, [clave])
    return rows[0] ? { imagen: rows[0].imagen } : null
  }

  static async guardar (entidad, clave, archivo) {
    const { tabla, pk } = ENTIDADES[entidad]
    await pool.query(`UPDATE ${tabla} SET imagen = $1 WHERE ${pk} = $2`, [archivo, clave])
  }
}
