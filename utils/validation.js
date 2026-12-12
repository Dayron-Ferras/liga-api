import { HttpError } from './httpError.js'

export const zodDetails = (error) => error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }))

// Recibe el resultado de safeParse(): devuelve los datos limpios o lanza un 400 con el detalle por campo.
export function validated (result) {
  if (!result.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Datos inválidos', zodDetails(result.error))
  }
  return result.data
}

// Escapa % _ \ para que una búsqueda del usuario no se interprete como comodín de LIKE
export const escapeLike = (texto) => texto.replace(/[\\%_]/g, '\\$&')
