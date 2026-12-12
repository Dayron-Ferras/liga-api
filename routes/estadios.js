import { Router } from 'express'
import { EstadioController } from '../controllers/estadios.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const estadiosRouter = Router()

estadiosRouter.use(authenticate)

estadiosRouter.get('/', asyncHandler(EstadioController.getAll)) // ?q=texto para buscar / autocompletar
estadiosRouter.get('/:nombre', asyncHandler(EstadioController.getByNombre))

estadiosRouter.post('/', authorize('ADMIN'), asyncHandler(EstadioController.create))
estadiosRouter.patch('/:nombre', authorize('ADMIN'), asyncHandler(EstadioController.update))
estadiosRouter.delete('/:nombre', authorize('ADMIN'), asyncHandler(EstadioController.delete))
