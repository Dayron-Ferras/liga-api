import z from 'zod'
import { noVacio, noVacioMsg, strictMsg } from './common.js'

export const ROLES = ['ADMIN', 'USER']

const nombre = z.string({
  required_error: 'El nombre de usuario (campo obligatorio).',
  invalid_type_error: 'El nombre de usuario debe ser un texto.'
}).trim().min(3, 'El nombre de usuario debe tener al menos 3 caracteres.').max(50, 'El nombre de usuario no puede pasar de 50 caracteres.')
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._@-]*$/u, 'El nombre de usuario solo puede tener letras, números, espacios y . _ @ -')

// Contraseña nueva: mínimo 8 caracteres. (Las contraseñas que ya existen no se tocan.)
export const contrasenaNueva = z.string({
  required_error: 'La contraseña (campo obligatorio).',
  invalid_type_error: 'La contraseña debe ser un texto.'
}).min(8, 'La contraseña debe tener al menos 8 caracteres.').max(100, 'La contraseña no puede pasar de 100 caracteres.')

const rol = z.enum(ROLES, { errorMap: () => ({ message: `El rol debe ser uno de: ${ROLES.join(', ')}.` }) })

const crear = z.object({
  nombre,
  contrasena: contrasenaNueva,
  rol: rol.default('USER')
}).strict(strictMsg)

const parcial = z.object({
  nombre: nombre.optional(),
  contrasena: contrasenaNueva.optional(),
  rol: rol.optional()
}).strict(strictMsg).refine(noVacio, noVacioMsg)

const cambioPassword = z.object({
  contrasena_actual: z.string({ required_error: 'La contraseña actual (campo obligatorio).' }).min(1, 'La contraseña actual (campo obligatorio).').max(200),
  contrasena_nueva: contrasenaNueva
}).strict(strictMsg)

const filtros = z.object({
  rol: rol.optional(),
  q: z.string().trim().min(1).max(50).optional()
}).strict('Filtro no reconocido. Filtros válidos: rol, q.')

export const validateUsuario = (input) => crear.safeParse(input)
export const validatePartialUsuario = (input) => parcial.safeParse(input)
export const validateCambioPassword = (input) => cambioPassword.safeParse(input)
export const validateFiltrosUsuarios = (query) => filtros.safeParse(query)
