import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { pool } from './config/db.js'
import { corsMiddleware } from './middlewares/cors.js'
import { errorHandler, notFound } from './middlewares/errorHandler.js'
import { authRouter } from './routes/auth.js'
import { usuariosRouter } from './routes/usuarios.js'
import { equiposRouter } from './routes/equipos.js'
import { estadiosRouter } from './routes/estadios.js'
import { temporadasRouter } from './routes/temporadas.js'
import { partidosRouter } from './routes/partidos.js'
import { estadisticasRouter } from './routes/estadisticas.js'
import { futbolistasRouter } from './routes/futbolistas.js'
import { jugadoresRouter } from './routes/jugadores.js'
import { entrenadoresRouter } from './routes/entrenadores.js'
import { reportesRouter } from './routes/reportes.js'
import { purgarHuerfanas } from './utils/imagenes.js'

const app = express()
app.disable('x-powered-by')
app.use(helmet())
app.use(express.json({ limit: '100kb' }))
app.use(corsMiddleware())

// Imágenes subidas: públicas (un <img> no puede enviar el token) y con nombres aleatorios imposibles de adivinar.
// Se permite que el frontend (otro origen) las muestre.
app.use('/imagenes', express.static(env.UPLOADS_DIR, {
  index: false,
  dotfiles: 'deny',
  maxAge: '1h',
  setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
}))

app.get('/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok', baseDeDatos: 'conectada' })
  } catch (e) { next(e) }
})

app.use('/auth', authRouter)
app.use('/usuarios', usuariosRouter)
app.use('/equipos', equiposRouter)
app.use('/estadios', estadiosRouter)
app.use('/temporadas', temporadasRouter)
app.use('/partidos/:idPartido/estadisticas', estadisticasRouter)
app.use('/partidos', partidosRouter)
app.use('/futbolistas', futbolistasRouter)
app.use('/jugadores', jugadoresRouter)
app.use('/entrenadores', entrenadoresRouter)
app.use('/reportes', reportesRouter)

app.use(notFound)
app.use(errorHandler)

app.listen(env.PORT, () => {
  console.log(`API escuchando en http://localhost:${env.PORT}`)
  purgarHuerfanas() // borra del disco imágenes que ya no usa ningún registro
})
