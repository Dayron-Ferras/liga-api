import z from 'zod'
import { texto, entero, fecha, noVacio, noVacioMsg, strictMsg } from './common.js'

const idPartido = z.string({
  required_error: 'El id del partido es obligatorio.',
  invalid_type_error: 'El id del partido debe ser un texto.'
}).trim().regex(/^[A-Za-z0-9_-]{1,20}$/, 'El id del partido solo puede tener letras, números, guion y guion bajo (máximo 20 caracteres).')

export const validateIdPartido = (valor) => idPartido.safeParse(valor)

const partidoBase = z.object({
  id_partido: idPartido,
  fecha: fecha('La fecha del partido'),
  id_temporada: entero('La temporada').positive('La temporada debe ser mayor que 0.').max(2147483647, 'La temporada no es válida.'),
  nombre_estadio: texto('El estadio'),
  equipo_local: texto('El equipo local'),
  equipo_visitante: texto('El equipo visitante'),
  goles_local: entero('Los goles del local').min(0, 'Los goles del local no pueden ser negativos.'),
  goles_visitante: entero('Los goles del visitante').min(0, 'Los goles del visitante no pueden ser negativos.'),
  asistencias_local: entero('Las asistencias del local').min(0, 'Las asistencias del local no pueden ser negativas.').default(0),
  asistencias_visitante: entero('Las asistencias del visitante').min(0, 'Las asistencias del visitante no pueden ser negativas.').default(0)
})

// Reglas que mezclan varios campos. Se aplican al partido completo (también al combinar un PATCH con lo guardado).
const reglas = (p, ctx) => {
  if (p.equipo_local === p.equipo_visitante) {
    ctx.addIssue({ code: 'custom', path: ['equipo_visitante'], message: 'El equipo local y el visitante no pueden ser el mismo.' })
  }
  if (p.asistencias_local > p.goles_local) {
    ctx.addIssue({ code: 'custom', path: ['asistencias_local'], message: 'Las asistencias del local no pueden superar a sus goles.' })
  }
  if (p.asistencias_visitante > p.goles_visitante) {
    ctx.addIssue({ code: 'custom', path: ['asistencias_visitante'], message: 'Las asistencias del visitante no pueden superar a sus goles.' })
  }
}

const partidoCompleto = partidoBase.superRefine(reglas)
// En PATCH no se cambia el id ni se envía "resultado": se calcula a partir de los goles
const partidoParcial = partidoBase.omit({ id_partido: true }).partial().strict(strictMsg).refine(noVacio, noVacioMsg)

export const validatePartido = (input) => partidoCompleto.safeParse(input)
export const validatePartialPartido = (input) => partidoParcial.safeParse(input)

// Filtros opcionales de GET /partidos
const filtros = z.object({
  temporada: z.coerce.number().int().positive().optional(),
  equipo: z.string().trim().min(1).max(50).optional(),
  rival: z.string().trim().min(1).max(50).optional(),
  local: z.string().trim().min(1).max(50).optional(),
  visitante: z.string().trim().min(1).max(50).optional(),
  estadio: z.string().trim().min(1).max(50).optional(),
  fecha: fecha('El filtro fecha').optional(),
  desde: fecha('El filtro desde').optional(),
  hasta: fecha('El filtro hasta').optional()
}).strict('Filtro no reconocido. Filtros válidos: temporada, equipo, rival, local, visitante, estadio, fecha, desde, hasta.')
  .refine((f) => !f.rival || f.equipo, { message: 'El filtro "rival" necesita también "equipo".', path: ['rival'] })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, { message: '"desde" no puede ser posterior a "hasta".', path: ['desde'] })

export const validateFiltros = (query) => filtros.safeParse(query)
