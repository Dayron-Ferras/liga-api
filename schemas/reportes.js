import z from 'zod'
import { validateFiltros } from './partidos.js'

export const TIPOS = ['posiciones', 'all-stars', 'estado-equipo', 'partidos']

const temporada = z.coerce.number({ invalid_type_error: 'La temporada debe ser un número.' }).int('La temporada debe ser un número entero.').positive('La temporada debe ser positiva.').max(2147483647)

const comunes = {
  formato: z.enum(['json', 'pdf'], { errorMap: () => ({ message: 'El formato debe ser json o pdf.' }) }).default('json'),
  lang: z.enum(['es', 'en'], { errorMap: () => ({ message: 'El idioma debe ser es o en.' }) }).default('es')
}

const mensaje = (campos) => `Parámetro no reconocido. Parámetros válidos: ${campos}.`
const esquemas = {
  posiciones: z.object({ temporada: temporada.optional(), ...comunes }).strict(mensaje('temporada, formato, lang')),
  'all-stars': z.object({ ...comunes }).strict(mensaje('formato, lang')),
  'estado-equipo': z.object({
    equipo: z.string({ required_error: 'El parámetro "equipo" es obligatorio.' }).trim().min(1, 'El parámetro "equipo" no puede estar vacío.').max(50),
    temporada: temporada.optional(),
    ...comunes
  }).strict(mensaje('equipo, temporada, formato, lang'))
}

// Valida los parámetros (query string) de un reporte. "partidos" reutiliza los filtros de GET /partidos.
export function validateReporte (tipo, query) {
  if (tipo !== 'partidos') return esquemas[tipo].safeParse(query)
  const { formato, lang, ...filtros } = query
  const base = z.object(comunes).safeParse({ formato, lang })
  if (!base.success) return base
  const f = validateFiltros(filtros)
  return f.success ? { success: true, data: { ...base.data, filtros: f.data } } : f
}

export const validateEnvio = (body) => z.object({
  reporte: z.enum(TIPOS, { errorMap: () => ({ message: `El reporte debe ser uno de: ${TIPOS.join(', ')}.` }) }),
  parametros: z.record(z.any()).default({}),
  destinatario: z.string({ required_error: 'El destinatario es obligatorio.' }).trim().toLowerCase().email('El correo del destinatario no es válido.').max(120, 'El correo es demasiado largo.'),
  asunto: z.string().trim().min(1).max(120, 'El asunto no puede pasar de 120 caracteres.').regex(/^[^\r\n]*$/, 'El asunto no puede tener saltos de línea.').optional(),
  mensaje: z.string().trim().max(1000, 'El mensaje no puede pasar de 1000 caracteres.').optional(),
  lang: comunes.lang
}).strict('Campo no reconocido. Campos válidos: reporte, parametros, destinatario, asunto, mensaje, lang.').safeParse(body)
