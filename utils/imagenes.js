import { randomBytes } from 'node:crypto'
import { mkdir, writeFile, unlink, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { env } from '../config/env.js'
import { pool } from '../config/db.js'

// Fragmento SQL que convierte la columna "imagen" (nombre de archivo) en la ruta pública, p. ej. /imagenes/ab12.png
export const urlImagenSql = (columna) => `CASE WHEN ${columna} IS NULL THEN NULL ELSE '/imagenes/' || ${columna} END AS imagen_url`

export const TAMANO_MAXIMO = 2 * 1024 * 1024 // 2 MB

const NOMBRE_VALIDO = /^[a-f0-9]{32}\.(png|jpg|webp)$/

// Se identifica el tipo por el CONTENIDO del archivo (no por su nombre ni por el Content-Type que declare el cliente).
// SVG y GIF no se aceptan a propósito: un SVG puede llevar scripts.
export function detectarTipo (b) {
  if (b.length > 12 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG' && b[4] === 0x0d && b[5] === 0x0a) return 'png'
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  return null
}

// Guarda la imagen con un nombre aleatorio (nunca se usa el nombre que mande el usuario) y devuelve ese nombre
export async function guardarImagen (buffer, extension) {
  await mkdir(env.UPLOADS_DIR, { recursive: true })
  const nombre = `${randomBytes(16).toString('hex')}.${extension}`
  await writeFile(join(env.UPLOADS_DIR, nombre), buffer, { flag: 'wx' })
  return nombre
}

export async function borrarImagen (nombre) {
  if (!nombre || !NOMBRE_VALIDO.test(nombre)) return // protege contra rutas raras
  await unlink(join(env.UPLOADS_DIR, nombre)).catch(() => {})
}

// Borra del disco las imágenes que ya no usa nadie (por ejemplo, de un equipo o jugador eliminado). Se ejecuta al arrancar.
export async function purgarHuerfanas () {
  try {
    const archivos = (await readdir(env.UPLOADS_DIR).catch(() => [])).filter((f) => NOMBRE_VALIDO.test(f))
    if (archivos.length === 0) return
    const { rows } = await pool.query('SELECT imagen FROM equipo WHERE imagen IS NOT NULL UNION SELECT imagen FROM futbolista WHERE imagen IS NOT NULL UNION SELECT imagen FROM estadio WHERE imagen IS NOT NULL')
    const usadas = new Set(rows.map((r) => r.imagen))
    await Promise.all(archivos.filter((f) => !usadas.has(f)).map((f) => borrarImagen(f)))
  } catch (e) {
    console.error('No se pudo limpiar imágenes huérfanas (¿se ejecutó sql/09_imagenes.sql?):', e.message)
  }
}
