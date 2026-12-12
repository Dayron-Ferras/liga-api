import z from 'zod'

const texto = (campo, max = 50) => z.string({
  required_error: `${campo} es obligatorio.`,
  invalid_type_error: `${campo} debe ser un texto.`
}).trim().min(1, `${campo} no puede estar vacío.`).max(max, `${campo} no puede pasar de ${max} caracteres.`)

const numero = (campo) => z.number({
  required_error: `${campo} es obligatorio.`,
  invalid_type_error: `${campo} debe ser un número.`
}).int(`${campo} debe ser un número entero.`).min(0, `${campo} no puede ser negativo.`)

const equipoBase = z.object({
  nombre_equipo: texto('El nombre del equipo'),
  campeonatos_participados: numero('Los campeonatos participados').default(0),
  campeonatos_ganados: numero('Los campeonatos ganados').default(0),
  mascota: texto('La mascota'),
  provincia: texto('La provincia')
})

const regla = (e) => e.campeonatos_ganados === undefined || e.campeonatos_participados === undefined || e.campeonatos_ganados <= e.campeonatos_participados
const reglaMsg = { message: 'Los campeonatos ganados no pueden superar a los participados.', path: ['campeonatos_ganados'] }

const equipoSchema = equipoBase.refine(regla, reglaMsg)
// En PATCH el nombre no se cambia (es la llave primaria) y todos los campos son opcionales
const equipoParcial = equipoBase.omit({ nombre_equipo: true }).partial().strict().refine(regla, reglaMsg)

export const validateEquipo = (input) => equipoSchema.safeParse(input)
export const validatePartialEquipo = (input) => equipoParcial.safeParse(input)
