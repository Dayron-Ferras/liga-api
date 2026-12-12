import { Router } from 'express'
import { PartidoController } from '../controllers/partidos.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const partidosRouter = Router()

partidosRouter.use(authenticate)

// Filtros: ?temporada= &equipo= &rival= &local= &visitante= &estadio= &fecha= &desde= &hasta=
partidosRouter.get('/', asyncHandler(PartidoController.getAll))
partidosRouter.get('/:id', asyncHandler(PartidoController.getById))

partidosRouter.post('/', authorize('ADMIN'), asyncHandler(PartidoController.create))
partidosRouter.patch('/:id', authorize('ADMIN'), asyncHandler(PartidoController.update))
partidosRouter.delete('/:id', authorize('ADMIN'), asyncHandler(PartidoController.delete))
