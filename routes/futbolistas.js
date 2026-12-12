import { Router } from 'express'
import { FutbolistaController } from '../controllers/futbolistas.js'
import { authenticate } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const futbolistasRouter = Router()

// Lectura para USER y ADMIN. Filtros: ?tipo= &equipo= &posicion= &q= (q busca por parte del nombre)
futbolistasRouter.use(authenticate)
futbolistasRouter.get('/', asyncHandler(FutbolistaController.getAll))
futbolistasRouter.get('/:id', asyncHandler(FutbolistaController.getById))
futbolistasRouter.get('/:id/estadisticas', asyncHandler(FutbolistaController.getEstadisticas))
