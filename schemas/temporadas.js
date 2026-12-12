import z from 'zod'
import { entero, fecha, noVacio, noVacioMsg, strictMsg } from './common.js'

const ordenOk = (t) => !t.fecha_inicio || !t.fecha_fin || t.fecha_fin > t.fecha_inicio
const ordenMsg = { message: 'La fecha de fin debe ser posterior a la de inicio.', path: ['fecha_fin'] }

const temporadaBase = z.object({
  id_temporada: entero('El id de la temporada').positive('El id de la temporada debe ser mayor que 0.').max(2147483647, 'El id de la temporada es demasiado grande.'),
  fecha_inicio: fecha('La fecha de inicio'),
  fecha_fin: fecha('La fecha de fin')
})

const temporadaParcial = temporadaBase.omit({ id_temporada: true }).partial().strict(strictMsg).refine(noVacio, noVacioMsg).refine(ordenOk, ordenMsg)

export const validateTemporada = (input) => temporadaBase.refine(ordenOk, ordenMsg).safeParse(input)
export const validatePartialTemporada = (input) => temporadaParcial.safeParse(input)
