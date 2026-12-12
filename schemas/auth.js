import z from 'zod'

const loginSchema = z.object({
  nombre: z.string({ required_error: 'El nombre de usuario es obligatorio.' }).trim().min(1, 'El nombre de usuario es obligatorio.').max(50),
  contrasena: z.string({ required_error: 'La contraseña es obligatoria.' }).min(1, 'La contraseña es obligatoria.').max(200)
})

export const validateLogin = (input) => loginSchema.safeParse(input)
