import { Router } from 'express'
import { JugadorController } from '../controllers/jugadores.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const jugadoresRouter = Router()

// Escritura: solo ADMIN. La lectura está en /futbolistas
jugadoresRouter.use(authenticate, authorize('ADMIN'))
jugadoresRouter.post('/', asyncHandler(JugadorController.create))
jugadoresRouter.patch('/:id', asyncHandler(JugadorController.update))
jugadoresRouter.delete('/:id', asyncHandler(JugadorController.delete))
