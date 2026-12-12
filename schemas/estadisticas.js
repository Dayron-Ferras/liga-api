import z from 'zod'
import { entero, noVacio, noVacioMsg } from './common.js'
import { idFutbolista } from './futbolistas.js'

const golesCampo = entero('Los goles').min(0, 'Los goles no pueden ser negativos.')
const asistCampo = entero('Las asistencias').min(0, 'Las asistencias no pueden ser negativas.')

const crear = z.object({
  id_futbolista: idFutbolista,
  goles: golesCampo.default(0),
  asistencias: asistCampo.default(0)
}).strict('Solo se permiten los campos id_futbolista, goles y asistencias.')

const parcial = z.object({
  goles: golesCampo.optional(),
  asistencias: asistCampo.optional()
}).strict('Solo se pueden modificar goles y asistencias.').refine(noVacio, noVacioMsg)

export const validateEstadistica = (input) => crear.safeParse(input)
export const validatePartialEstadistica = (input) => parcial.safeParse(input)
