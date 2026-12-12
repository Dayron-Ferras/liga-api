import { Router } from 'express'
import { TemporadaController } from '../controllers/temporadas.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const temporadasRouter = Router()

temporadasRouter.use(authenticate)

temporadasRouter.get('/', asyncHandler(TemporadaController.getAll))
temporadasRouter.get('/:id', asyncHandler(TemporadaController.getById))

temporadasRouter.post('/', authorize('ADMIN'), asyncHandler(TemporadaController.create))
temporadasRouter.patch('/:id', authorize('ADMIN'), asyncHandler(TemporadaController.update))
temporadasRouter.delete('/:id', authorize('ADMIN'), asyncHandler(TemporadaController.delete))
