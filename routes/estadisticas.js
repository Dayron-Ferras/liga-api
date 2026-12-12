import { Router } from 'express'
import { EstadisticaController } from '../controllers/estadisticas.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

// Se monta en /partidos/:idPartido/estadisticas (mergeParams para ver :idPartido)
export const estadisticasRouter = Router({ mergeParams: true })

estadisticasRouter.use(authenticate)

estadisticasRouter.get('/', asyncHandler(EstadisticaController.getAll))
estadisticasRouter.get('/:idFutbolista', asyncHandler(EstadisticaController.getOne))

estadisticasRouter.post('/', authorize('ADMIN'), asyncHandler(EstadisticaController.create))
estadisticasRouter.patch('/:idFutbolista', authorize('ADMIN'), asyncHandler(EstadisticaController.update))
estadisticasRouter.delete('/:idFutbolista', authorize('ADMIN'), asyncHandler(EstadisticaController.delete))
