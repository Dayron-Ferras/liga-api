import { Router } from 'express'
import { EquipoController } from '../controllers/equipos.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const equiposRouter = Router()

// Todo el módulo exige sesión iniciada
equiposRouter.use(authenticate)

// USER y ADMIN pueden consultar
equiposRouter.get('/', asyncHandler(EquipoController.getAll))
equiposRouter.get('/:nombre', asyncHandler(EquipoController.getByNombre))

// Solo ADMIN puede modificar
equiposRouter.post('/', authorize('ADMIN'), asyncHandler(EquipoController.create))
equiposRouter.patch('/:nombre', authorize('ADMIN'), asyncHandler(EquipoController.update))
equiposRouter.delete('/:nombre', authorize('ADMIN'), asyncHandler(EquipoController.delete))
