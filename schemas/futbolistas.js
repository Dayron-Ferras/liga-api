import z from 'zod'
import { texto, entero, noVacio, noVacioMsg } from './common.js'

export const POSICIONES = ['DELANTERO', 'CENTROCAMPISTA', 'DEFENSA', 'PORTERO']

// Estadísticas propias de cada posición (cada una vive en su propia tabla en la BD)
export const CAMPOS_POSICION = {
  DELANTERO: ['tiros_puerta'],
  CENTROCAMPISTA: ['pases_completos', 'intercepciones'],
  DEFENSA: ['entradas', 'bloqueos'],
  PORTERO: ['atajadas', 'goles_encajados']
}
export const TODOS_CAMPOS_POSICION = Object.values(CAMPOS_POSICION).flat()

const ETIQUETAS = {
  tiros_puerta: 'Los tiros a puerta',
  pases_completos: 'Los pases completos',
  intercepciones: 'Las intercepciones',
  entradas: 'Las entradas',
  bloqueos: 'Los bloqueos',
  atajadas: 'Las atajadas',
  goles_encajados: 'Los goles encajados'
}

const noNegativo = (campo) => entero(campo).min(0, `${campo} no pueden ser negativos.`)

// Letras (con tildes y otras letras latinas), espacios, puntos, guiones y apóstrofes. Igual que el trigger de la BD.
const NOMBRE_RE = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F][A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F .'-]*$/

export const idFutbolista = z.string({
  required_error: 'El id es obligatorio.',
  invalid_type_error: 'El id debe ser un texto.'
}).trim().regex(/^[A-Za-z0-9_-]{1,20}$/, 'El id solo puede tener letras, números, guion y guion bajo (máximo 20 caracteres).')

export const validateIdFutbolista = (valor) => idFutbolista.safeParse(valor)

const nombre = z.string({
  required_error: 'El nombre (campo obligatorio).',
  invalid_type_error: 'El nombre debe ser un texto.'
}).trim().min(1, 'El nombre no puede estar vacío.').max(100, 'El nombre no puede pasar de 100 caracteres.')
  .regex(NOMBRE_RE, 'El nombre solo puede tener letras, espacios, puntos, guiones y apóstrofes.')

const numero = entero('El número de camiseta').min(1, 'El número de camiseta debe estar entre 1 y 99.').max(99, 'El número de camiseta debe estar entre 1 y 99.')
const edad = entero('La edad').min(1, 'La edad debe estar entre 1 y 100.').max(100, 'La edad debe estar entre 1 y 100.')

const strictJugador = 'Hay campos que no pertenecen a un jugador o que no corresponden a la posición indicada.'

const jugadorBase = z.object({
  id_futbolista: idFutbolista,
  nombre,
  numero,
  edad,
  id_equipo: texto('El equipo'),
  partidos_jugados: noNegativo('Los partidos jugados').default(0),
  goles: noNegativo('Los goles').default(0),
  asistencias: noNegativo('Las asistencias').default(0)
})

// Un esquema por posición: solo acepta los campos de esa posición
const variantes = POSICIONES.map((pos) => jugadorBase.extend({
  posicion: z.literal(pos),
  ...Object.fromEntries(CAMPOS_POSICION[pos].map((c) => [c, noNegativo(ETIQUETAS[c]).default(0)]))
}).strict(strictJugador))

const jugadorSchema = z.discriminatedUnion('posicion', variantes)

const fallo = (campo, mensaje) => ({ success: false, error: { issues: [{ path: [campo], message: mensaje }] } })

export function validateJugador (input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return fallo('', 'El cuerpo debe ser un objeto JSON.')
  if (!POSICIONES.includes(input.posicion)) return fallo('posicion', `La posición debe ser una de: ${POSICIONES.join(', ')}.`)
  return jugadorSchema.safeParse(input)
}

// PATCH: todo opcional. La coherencia entre posición y estadísticas se comprueba en el controlador.
const jugadorParcial = z.object({
  nombre: nombre.optional(),
  numero: numero.optional(),
  edad: edad.optional(),
  id_equipo: texto('El equipo').optional(),
  partidos_jugados: noNegativo('Los partidos jugados').optional(),
  goles: noNegativo('Los goles').optional(),
  asistencias: noNegativo('Las asistencias').optional(),
  posicion: z.enum(POSICIONES, { errorMap: () => ({ message: `La posición debe ser una de: ${POSICIONES.join(', ')}.` }) }).optional(),
  ...Object.fromEntries(TODOS_CAMPOS_POSICION.map((c) => [c, noNegativo(ETIQUETAS[c]).optional()]))
}).strict(strictJugador).refine(noVacio, noVacioMsg)

export const validatePartialJugador = (input) => jugadorParcial.safeParse(input)

// ---- Entrenadores ----
const entrenadorBase = z.object({
  id_futbolista: idFutbolista,
  nombre,
  numero: numero.optional(),
  edad,
  id_equipo: texto('El equipo'),
  anios_exp: entero('Los años de experiencia').min(0, 'Los años de experiencia no pueden ser negativos.').max(80, 'Los años de experiencia no pueden pasar de 80.')
}).strict('Hay campos que no pertenecen a un entrenador.')

const entrenadorParcial = entrenadorBase.omit({ id_futbolista: true }).partial().strict('Hay campos que no se pueden modificar o que no pertenecen a un entrenador.').refine(noVacio, noVacioMsg)

export const validateEntrenador = (input) => entrenadorBase.safeParse(input)
export const validatePartialEntrenador = (input) => entrenadorParcial.safeParse(input)

// ---- Filtros de GET /futbolistas ----
const filtros = z.object({
  tipo: z.enum(['JUGADOR', 'ENTRENADOR'], { errorMap: () => ({ message: 'tipo debe ser JUGADOR o ENTRENADOR.' }) }).optional(),
  equipo: z.string().trim().min(1).max(50).optional(),
  posicion: z.enum(POSICIONES, { errorMap: () => ({ message: `posicion debe ser una de: ${POSICIONES.join(', ')}.` }) }).optional(),
  q: z.string().trim().min(1).max(100).optional()
}).strict('Filtro no reconocido. Filtros válidos: tipo, equipo, posicion, q.')

export const validateFiltrosFutbolistas = (query) => filtros.safeParse(query)
