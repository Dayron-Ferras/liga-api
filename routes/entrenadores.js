import { Router } from 'express'
import { EntrenadorController } from '../controllers/entrenadores.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const entrenadoresRouter = Router()

entrenadoresRouter.use(authenticate, authorize('ADMIN'))
entrenadoresRouter.post('/', asyncHandler(EntrenadorController.create))
entrenadoresRouter.patch('/:id', asyncHandler(EntrenadorController.update))
entrenadoresRouter.delete('/:id', asyncHandler(EntrenadorController.delete))
