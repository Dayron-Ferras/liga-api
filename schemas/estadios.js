import z from 'zod'
import { texto, entero, noVacio, noVacioMsg, strictMsg } from './common.js'

const estadioBase = z.object({
  nombre: texto('El nombre del estadio'),
  capacidad_max: entero('La capacidad máxima').positive('La capacidad máxima debe ser mayor que 0.'),
  audiencia_total: entero('La audiencia total').min(0, 'La audiencia total no puede ser negativa.').default(0)
})

const estadioParcial = estadioBase.partial().strict(strictMsg).refine(noVacio, noVacioMsg)

export const validateEstadio = (input) => estadioBase.safeParse(input)
export const validatePartialEstadio = (input) => estadioParcial.safeParse(input)
