import { Router } from 'express'
import { UsuarioController } from '../controllers/usuarios.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const usuariosRouter = Router()

// Toda la gestión de cuentas es solo para ADMIN
usuariosRouter.use(authenticate, authorize('ADMIN'))

usuariosRouter.get('/', asyncHandler(UsuarioController.getAll)) // ?rol= &q=
usuariosRouter.get('/:id', asyncHandler(UsuarioController.getById))
usuariosRouter.post('/', asyncHandler(UsuarioController.create))
usuariosRouter.patch('/:id', asyncHandler(UsuarioController.update))
usuariosRouter.delete('/:id', asyncHandler(UsuarioController.delete))
