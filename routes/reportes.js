import { Router } from 'express'
import { ReporteController } from '../controllers/reportes.js'
import { authenticate } from '../middlewares/auth.js'
import { limitarEnvios } from '../middlewares/limitarEnvios.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const reportesRouter = Router()

// USER y ADMIN pueden consultar y descargar reportes.
reportesRouter.use(authenticate)

// POST /reportes/enviar  { reporte, parametros, destinatario, asunto?, mensaje?, lang? }  → envía el PDF por correo
reportesRouter.post('/enviar', limitarEnvios, asyncHandler(ReporteController.enviar))

// GET /reportes/:tipo?formato=json|pdf&lang=es|en   (tipo: posiciones | all-stars | estado-equipo | partidos)
reportesRouter.get('/:tipo', asyncHandler(ReporteController.generar))
