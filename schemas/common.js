import z from 'zod'

export const texto = (campo, max = 50) => z.string({
  required_error: `${campo} (campo obligatorio).`,
  invalid_type_error: `${campo} debe ser un texto.`
}).trim().min(1, `${campo} no puede estar vacío.`).max(max, `${campo} no puede pasar de ${max} caracteres.`)

export const entero = (campo) => z.number({
  required_error: `${campo} (campo obligatorio).`,
  invalid_type_error: `${campo} debe ser un número.`
}).int(`${campo} debe ser un número entero.`)

// Fecha en formato YYYY-MM-DD y que exista de verdad (rechaza 2023-02-30)
export const fecha = (campo) => z.string({
  required_error: `${campo} es obligatoria.`,
  invalid_type_error: `${campo} debe ser un texto con formato AAAA-MM-DD.`
}).regex(/^\d{4}-\d{2}-\d{2}$/, `${campo} debe tener el formato AAAA-MM-DD.`)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
  }, `${campo} no es una fecha válida.`)

// Id numérico que llega por la URL (/temporadas/2023)
const idSchema = z.coerce.number({ invalid_type_error: 'El id debe ser un número entero.' })
  .int('El id debe ser un número entero.').positive('El id debe ser positivo.').max(2147483647, 'El id es demasiado grande.')
export const validateId = (valor) => idSchema.safeParse(valor)

export const noVacio = (obj) => Object.keys(obj).length > 0
export const noVacioMsg = { message: 'Debes enviar al menos un campo para modificar.' }
export const strictMsg = 'No se permite modificar o enviar campos que no pertenecen a este recurso.'
